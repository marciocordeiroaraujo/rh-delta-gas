-- =============================================================================
-- RH GÁS — Escalas 5x2 · Fases 9A/9B: usuários, empresas e assinaturas
-- Rode este arquivo no projeto Supabase (SQL Editor ou psql). É idempotente.
--
-- Regras do dono do sistema:
--   • NÃO existe teste grátis automático: quem libera é o administrador, dizendo
--     quantos dias a conta fica ativa (modo 'teste').
--   • Assinatura normal é mensal (R$ 100,00), com cartão/PIX e cobrança
--     automática (o Asaas entra na Fase 9C).
--   • O app mostra sempre quanto falta: "Modo teste · 12 dias" ou
--     "Mensal · vence 05/01/2027 (23 dias)".
--
-- Depois de rodar, para virar administrador:
--   update public.perfis set papel = 'admin' where email = 'SEU_EMAIL';
-- =============================================================================

create extension if not exists "pgcrypto";

-- --------------------------------- empresas ---------------------------------
create table if not exists public.empresas (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  cnpj       text,
  criado_em  timestamptz not null default now()
);

-- ---------------------------------- perfis ----------------------------------
create table if not exists public.perfis (
  id         uuid primary key references auth.users (id) on delete cascade,
  nome       text,
  email      text,
  papel      text not null default 'usuario' check (papel in ('admin', 'usuario')),
  empresa_id uuid references public.empresas (id) on delete set null,
  criado_em  timestamptz not null default now()
);

-- -------------------------------- assinaturas -------------------------------
create table if not exists public.assinaturas (
  id                  uuid primary key default gen_random_uuid(),
  empresa_id          uuid not null references public.empresas (id) on delete cascade,
  usuario_id          uuid references auth.users (id) on delete set null,
  -- 'teste' = liberado manualmente pelo admin; 'mensal' = cobrança do Asaas
  modo                text not null default 'mensal' check (modo in ('teste', 'mensal')),
  status              text not null default 'pendente'
                      check (status in ('pendente', 'teste', 'ativa', 'vencida', 'cancelada')),
  valor_centavos      integer not null default 10000,
  inicio_em           date,
  vence_em            date,
  dias_concedidos     integer,
  origem              text not null default 'manual' check (origem in ('manual', 'asaas')),
  asaas_cliente_id    text,
  asaas_assinatura_id text,
  observacao          text,
  atualizado_em       timestamptz not null default now()
);

-- Colunas que faltarem em bancos criados por versões anteriores do script
alter table public.assinaturas add column if not exists modo            text not null default 'mensal';
alter table public.assinaturas add column if not exists inicio_em       date;
alter table public.assinaturas add column if not exists dias_concedidos integer;
alter table public.assinaturas add column if not exists origem          text not null default 'manual';
alter table public.assinaturas add column if not exists observacao      text;
alter table public.assinaturas add column if not exists valor_centavos  integer not null default 10000;

-- ------------------- cadastro: cria perfil + empresa + assinatura -----------
-- Sem dias concedidos: a conta fica 'pendente' até o administrador liberar.
create or replace function public.novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  nova_empresa uuid;
begin
  insert into public.empresas (nome)
  values (coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), new.email))
  returning id into nova_empresa;

  insert into public.perfis (id, nome, email, papel, empresa_id)
  values (new.id, new.raw_user_meta_data ->> 'nome', new.email, 'usuario', nova_empresa);

  insert into public.assinaturas (empresa_id, usuario_id, modo, status, origem, observacao)
  values (nova_empresa, new.id, 'mensal', 'pendente', 'manual',
          'Aguardando liberação do administrador');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.novo_usuario();

-- --------------------- leitura da assinatura pelo próprio app ---------------
-- Devolve o modo, o status efetivo (vira 'vencida' quando passa do vencimento)
-- e quantos dias faltam — é o que alimenta o selo "Modo teste · N dias".
create or replace function public.minha_assinatura()
returns table (
  modo           text,
  status         text,
  vence_em       date,
  dias_restantes integer,
  valor_centavos integer,
  inicio_em      date
)
language sql
stable
security definer
set search_path = public
as $$
  select a.modo,
         case
           when a.status = 'cancelada' then 'cancelada'
           when a.vence_em is null then 'pendente'
           when a.vence_em < current_date then 'vencida'
           else a.status
         end as status,
         a.vence_em,
         case when a.vence_em is null then 0 else greatest(0, a.vence_em - current_date) end,
         a.valor_centavos,
         a.inicio_em
    from public.assinaturas a
    join public.perfis p on p.empresa_id = a.empresa_id
   where p.id = auth.uid()
   order by a.atualizado_em desc
   limit 1
$$;

revoke all on function public.minha_assinatura() from public;
grant execute on function public.minha_assinatura() to authenticated;

-- --------------- liberação manual de dias (admin / service_role) -------------
-- Exemplo: select public.conceder_dias('<empresa_id>', 30, 'teste', 'combinado no zap');
create or replace function public.conceder_dias(
  p_empresa uuid,
  p_dias integer,
  p_modo text default 'teste',
  p_observacao text default null
)
returns public.assinaturas
language plpgsql
security definer
set search_path = public
as $$
declare
  resultado public.assinaturas;
  novo_status text := case when p_modo = 'teste' then 'teste' else 'ativa' end;
begin
  update public.assinaturas
     set modo            = p_modo,
         status          = novo_status,
         inicio_em       = current_date,
         vence_em        = current_date + p_dias,
         dias_concedidos = p_dias,
         origem          = 'manual',
         observacao      = coalesce(p_observacao, observacao),
         atualizado_em   = now()
   where empresa_id = p_empresa
  returning * into resultado;

  if resultado.id is null then
    insert into public.assinaturas
      (empresa_id, modo, status, inicio_em, vence_em, dias_concedidos, origem, observacao)
    values
      (p_empresa, p_modo, novo_status, current_date, current_date + p_dias, p_dias, 'manual',
       p_observacao)
    returning * into resultado;
  end if;

  return resultado;
end;
$$;

revoke all on function public.conceder_dias(uuid, integer, text, text) from public;

-- ------------------- visão do administrador (usada na 9D) -------------------
create or replace function public.usuarios_admin()
returns table (
  usuario_id     uuid,
  nome           text,
  email          text,
  papel          text,
  empresa        text,
  empresa_id     uuid,
  modo           text,
  status         text,
  vence_em       date,
  dias_restantes integer
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.nome, p.email, p.papel, e.nome, p.empresa_id,
         a.modo,
         case
           when a.status = 'cancelada' then 'cancelada'
           when a.vence_em is null then 'pendente'
           when a.vence_em < current_date then 'vencida'
           else a.status
         end,
         a.vence_em,
         case when a.vence_em is null then 0 else greatest(0, a.vence_em - current_date) end
    from public.perfis p
    left join public.empresas e on e.id = p.empresa_id
    left join public.assinaturas a on a.empresa_id = p.empresa_id
   where exists (select 1 from public.perfis adm where adm.id = auth.uid() and adm.papel = 'admin')
   order by p.nome
$$;

revoke all on function public.usuarios_admin() from public;
grant execute on function public.usuarios_admin() to authenticated;

-- ------------------------------------ RLS -----------------------------------
alter table public.empresas    enable row level security;
alter table public.perfis      enable row level security;
alter table public.assinaturas enable row level security;

drop policy if exists "perfil proprio" on public.perfis;
create policy "perfil proprio" on public.perfis
  for select using (id = auth.uid());

drop policy if exists "perfil atualiza proprio" on public.perfis;
create policy "perfil atualiza proprio" on public.perfis
  for update using (id = auth.uid());

drop policy if exists "empresa do perfil" on public.empresas;
create policy "empresa do perfil" on public.empresas
  for select using (id in (select empresa_id from public.perfis where id = auth.uid()));

drop policy if exists "assinatura da empresa" on public.assinaturas;
create policy "assinatura da empresa" on public.assinaturas
  for select using (empresa_id in (select empresa_id from public.perfis where id = auth.uid()));

-- ---------------------------------- índices ---------------------------------
create index if not exists ix_perfis_empresa      on public.perfis (empresa_id);
create index if not exists ix_assinaturas_empresa on public.assinaturas (empresa_id);
create index if not exists ix_assinaturas_status  on public.assinaturas (status, vence_em);

-- =============================================================================
-- Fase 9D — administração de contas (só o administrador usa)
-- Todas as funções conferem quem está chamando antes de agir.
-- =============================================================================

create or replace function public.sou_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin')
$$;

grant execute on function public.sou_admin() to authenticated;

-- Redefine a senha de qualquer conta (o administrador informa a nova senha).
create or replace function public.admin_resetar_senha(p_email text, p_nova text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  if not public.sou_admin() then
    raise exception 'Somente o administrador pode redefinir senhas.';
  end if;
  if length(coalesce(p_nova, '')) < 6 then
    raise exception 'A nova senha precisa ter pelo menos 6 caracteres.';
  end if;

  update auth.users
     set encrypted_password = crypt(p_nova, gen_salt('bf')),
         updated_at = now()
   where lower(email) = lower(p_email);

  if not found then
    raise exception 'Usuário % não encontrado.', p_email;
  end if;
end;
$$;

revoke all on function public.admin_resetar_senha(text, text) from public;
grant execute on function public.admin_resetar_senha(text, text) to authenticated;

-- Libera (ou renova) dias de acesso para um e-mail, escolhendo o modo.
create or replace function public.admin_conceder_dias(
  p_email text,
  p_dias integer,
  p_modo text default 'teste',
  p_observacao text default null
)
returns public.assinaturas
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  empresa uuid;
begin
  if not public.sou_admin() then
    raise exception 'Somente o administrador pode liberar dias.';
  end if;
  if p_dias is null or p_dias < 1 then
    raise exception 'Informe quantos dias liberar (mínimo 1).';
  end if;
  if p_modo not in ('teste', 'mensal') then
    raise exception 'Modo inválido: use teste ou mensal.';
  end if;

  select p.empresa_id into empresa from public.perfis p where lower(p.email) = lower(p_email);
  if empresa is null then
    raise exception 'Usuário % não encontrado (ou sem empresa).', p_email;
  end if;

  return public.conceder_dias(empresa, p_dias, p_modo, p_observacao);
end;
$$;

revoke all on function public.admin_conceder_dias(text, integer, text, text) from public;
grant execute on function public.admin_conceder_dias(text, integer, text, text) to authenticated;

-- Cancela / bloqueia / reativa a assinatura de um e-mail.
create or replace function public.admin_definir_status(p_email text, p_status text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.sou_admin() then
    raise exception 'Somente o administrador pode alterar o status.';
  end if;
  if p_status not in ('pendente', 'teste', 'ativa', 'vencida', 'cancelada') then
    raise exception 'Status inválido: %', p_status;
  end if;

  update public.assinaturas a
     set status = p_status, atualizado_em = now()
   where a.empresa_id in (
     select empresa_id from public.perfis where lower(email) = lower(p_email)
   );

  if not found then
    raise exception 'Assinatura de % não encontrada.', p_email;
  end if;
end;
$$;

revoke all on function public.admin_definir_status(text, text) from public;
grant execute on function public.admin_definir_status(text, text) to authenticated;

-- -------- backfill: garante perfil/empresa/assinatura nas contas antigas -----
do $$
declare
  usuario record;
  empresa uuid;
  v_admin_email text := 'marcioa4raujo@gmail.com';
begin
  for usuario in
    select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'nome', u.email) as nome
      from auth.users u
     where not exists (select 1 from public.perfis p where p.id = u.id)
  loop
    insert into public.empresas (nome) values (usuario.nome) returning id into empresa;

    insert into public.perfis (id, nome, email, papel, empresa_id)
    values (usuario.id, usuario.nome, usuario.email,
            case when lower(usuario.email) = lower(v_admin_email) then 'admin' else 'usuario' end,
            empresa);

    insert into public.assinaturas
      (empresa_id, usuario_id, modo, status, valor_centavos, origem, observacao)
    values (empresa, usuario.id, 'mensal', 'pendente', 10000, 'manual',
            'Aguardando liberação do administrador');
  end loop;
end;
$$;

-- Conta do administrador: liberada por 10 anos.
update public.assinaturas a
   set modo = 'mensal',
       status = 'ativa',
       inicio_em = current_date,
       vence_em = current_date + 3650,
       valor_centavos = 10000,
       observacao = 'Conta do administrador',
       atualizado_em = now()
 where a.empresa_id in (
   select empresa_id from public.perfis where lower(email) = lower('marcioa4raujo@gmail.com')
 );

