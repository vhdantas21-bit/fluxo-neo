-- FLUXO NEO — "Meu dia" e exclusão da conta pelo próprio usuário
-- Executar no Supabase: SQL Editor → New query → colar → Run.
-- Pode ser executada mais de uma vez sem erro.
--
-- O app detecta sozinho se esta migração já foi aplicada: antes dela, tudo
-- continua funcionando; só o "Meu dia" fica neste aparelho e o botão de
-- excluir a conta avisa que ainda não está disponível.

-- ---------------------------------------------------------------------------
-- "Meu dia": dia em que a tarefa foi escolhida para a lista do dia
-- ---------------------------------------------------------------------------
alter table public.tasks
  add column if not exists my_day date;

-- ---------------------------------------------------------------------------
-- Excluir a própria conta (LGPD, art. 18)
--
-- Apaga o usuário em auth.users; perfil, projetos, categorias, tarefas,
-- subtarefas e lembretes saem juntos (todas as tabelas têm "on delete cascade"
-- para auth.users). SECURITY DEFINER porque o usuário comum não pode mexer em
-- auth.users; a função só apaga a conta de quem a chama (auth.uid()).
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sessão inválida' using errcode = '28000';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
