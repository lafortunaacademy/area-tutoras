-- A nota que a cliente dá a uma sessão ou tutoria que já aconteceu.
--
-- Fica aqui, e não no controle, por dois motivos. A base de tutorias é o
-- histórico da cliente, e ninguém de fora da equipe deveria escrever nela.
-- E a nota só serve agrupada — a média de uma tutora, de um tipo de sessão,
-- de um ciclo —, que é conta de banco, não de página.
--
-- Uma avaliação por sessão e por cliente: a última vale, e ela pode mudar de
-- ideia. `sessao_id` é o id da linha no controle; `mentorada_id`, o da área
-- dela, normalizado como no resto do sistema.

create table if not exists public.tutoria_avaliacoes (
  id uuid primary key default gen_random_uuid(),
  mentorada_id text not null,
  sessao_id text not null,
  nota smallint not null check (nota between 1 and 5),
  comentario text,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);

create unique index if not exists tutoria_avaliacoes_uma_por_sessao
  on public.tutoria_avaliacoes (mentorada_id, sessao_id);

create index if not exists tutoria_avaliacoes_sessao on public.tutoria_avaliacoes (sessao_id);

-- Como nas outras tabelas, quem lê e escreve é o servidor, com a chave de
-- serviço; o navegador nunca fala com esta tabela.
alter table public.tutoria_avaliacoes enable row level security;
