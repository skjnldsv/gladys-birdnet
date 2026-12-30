-- Invented birds for a fresh BirdNET-Go database: a regular, a first-timer and a doubtful one.
INSERT INTO labels (scientific_name, model_id, label_type_id, taxonomic_class_id)
SELECT
  column1,
  (SELECT min(id) FROM ai_models),
  (SELECT id FROM label_types WHERE name = 'species'),
  (SELECT id FROM taxonomic_classes WHERE name = 'Aves')
FROM (VALUES ('Turdus merula'), ('Upupa epops'), ('Strix aluco'));

-- Blackbird: every 8 hours for 40 days.
WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 119)
INSERT INTO detections (model_id, label_id, detected_at, confidence)
SELECT model_id, id, unixepoch() - 3600 - i * 28800, 0.95
FROM labels, n
WHERE scientific_name = 'Turdus merula';

-- Hoopoe: once, two minutes ago.
INSERT INTO detections (model_id, label_id, detected_at, confidence)
SELECT model_id, id, unixepoch() - 120, 0.93 FROM labels WHERE scientific_name = 'Upupa epops';

-- Tawny owl: 250 times in the last minute, but BirdNET-Go is not sure.
WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 249)
INSERT INTO detections (model_id, label_id, detected_at, confidence)
SELECT model_id, id, unixepoch() - i % 60, 0.5
FROM labels, n
WHERE scientific_name = 'Strix aluco';
