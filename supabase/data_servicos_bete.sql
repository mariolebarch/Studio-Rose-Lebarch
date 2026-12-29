-- Cadastra os procedimentos da Bete, baseado na tabela de preços dela.
-- Rode em: Supabase Studio → SQL Editor → New query → Run.
--
-- Se a Bete tiver mais de um registro com "bete" no nome, ajuste o
-- "where name ilike '%bete%'" abaixo para o nome exato dela antes de rodar.

insert into services (id, professional_id, category_id, name, description, duration_min, price, active)
select
  'bete-' || slug,
  (select id from professionals where name ilike '%bete%'),
  category_id, name, '', duration_min, price, true
from (values
    ('aplicacao-fibra', 'maos', 'Aplicação de Fibra', 120, 160.00),
    ('manutencao', 'maos', 'Manutenção', 90, 100.00),
    ('blindagem-mao', 'extras', 'Blindagem Mão', 40, 80.00),
    ('blindagem-pe', 'extras', 'Blindagem Pé', 40, 80.00),
    ('pe-e-mao', 'combos', 'Pé e Mão', 90, 60.00),
    ('pe-separado', 'pes', 'Pé (separado)', 45, 40.00),
    ('mao-separada', 'maos', 'Mão (separada)', 45, 40.00),
    ('esmaltacao-gel', 'maos', 'Esmaltação em Gel', 60, 50.00),
    ('reposicao-unha', 'maos', 'Reposição de Unha (por unha)', 15, 10.00)
  ) as svc(slug, category_id, name, duration_min, price)
on conflict (id) do nothing;
