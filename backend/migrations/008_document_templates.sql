CREATE TABLE IF NOT EXISTS document_templates (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  target_kind TEXT NOT NULL CHECK (target_kind IN ('BAIL', 'MANDAT', 'DOCUMENT')),
  category TEXT NOT NULL,
  content_html TEXT NOT NULL,
  default_content_html TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS document_templates_target_idx
  ON document_templates(target_kind, sort_order, name);

CREATE TABLE IF NOT EXISTS document_template_versions (
  id BIGSERIAL PRIMARY KEY,
  template_id BIGINT NOT NULL REFERENCES document_templates(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version > 0),
  content_html TEXT NOT NULL,
  created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (template_id, version)
);
CREATE INDEX IF NOT EXISTS document_template_versions_template_idx
  ON document_template_versions(template_id, version DESC);

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS template_id BIGINT REFERENCES document_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS content_html TEXT;
CREATE INDEX IF NOT EXISTS documents_template_idx ON documents(template_id);

WITH modeles(code, name, description, target_kind, category, html, sort_order) AS (
  VALUES
  (
    'BAIL_HABITATION',
    'Bail d''habitation',
    'Modèle de bail à compléter avec les informations du logement et du locataire.',
    'BAIL',
    'Bail rédigé',
    $modele$
<h1>{{agenceNom}}</h1>
<p>{{agenceAdresse}}, {{agenceVille}}<br>Tél. {{agenceTelephone}} — {{agenceEmail}}<br>CC {{agenceCC}} — RCCM {{agenceRCCM}}</p>
<hr>
<h1>Contrat de bail d'habitation</h1>
<p><strong>Modèle à faire valider par la directrice avant usage.</strong></p>
<p>Fait à {{agenceVille}}, le {{dateDuJour}}.</p>
<p>Entre <strong>{{agenceNom}}</strong>, agence immobilière, représentée par sa directrice, ci-après désignée le bailleur, et <strong>{{locatairePrenom}} {{locataireNom}}</strong>, né(e) le {{locataireDateNaissance}}, demeurant à {{locataireAdresse}}, ci-après désigné(e) le locataire.</p>
<h2>Désignation du logement</h2>
<p>Le logement concerné est situé à {{proprieteAdresse}}, {{proprieteVille}}, et porte la désignation <strong>{{uniteDesignation}}</strong> ({{uniteType}}).</p>
<h2>Conditions financières</h2>
<table>
  <tbody>
    <tr><td>Loyer mensuel</td><td>{{loyerMensuel}} FCFA</td></tr>
    <tr><td>Loyer en lettres</td><td>{{loyerMensuelLettres}}</td></tr>
    <tr><td>Caution</td><td>{{cautionMontant}} FCFA ({{cautionMois}} mois)</td></tr>
    <tr><td>Avance</td><td>{{avanceMontant}} FCFA ({{avanceMois}} mois)</td></tr>
    <tr><td>Frais d'entrée</td><td>{{fraisEntree}} FCFA</td></tr>
  </tbody>
</table>
<h2>Durée</h2>
<p>Date d'entrée : {{bailDateDebut}}.<br>Date de fin : {{bailDateFin}}.</p>
<h2>Clauses particulières</h2>
<p>[À compléter par la directrice avant signature.]</p>
<h2>Signatures</h2>
<p>Le bailleur : {{agenceNom}}<br>Le locataire : {{locatairePrenom}} {{locataireNom}}</p>
<p><em>Document de travail à relire et à valider avant toute signature.</em></p>
$modele$,
    10
  ),
  (
    'AVENANT_BAIL',
    'Avenant au bail',
    'Modèle d''avenant pour une modification du bail en cours.',
    'BAIL',
    'Bail rédigé',
    $modele$
<h1>{{agenceNom}}</h1>
<p>{{agenceAdresse}}, {{agenceVille}}<br>Tél. {{agenceTelephone}} — {{agenceEmail}}</p>
<hr>
<h1>Avenant au bail d'habitation</h1>
<p><strong>Modèle à faire valider par la directrice avant usage.</strong></p>
<p>Fait à {{agenceVille}}, le {{dateDuJour}}.</p>
<p>Le présent avenant complète le bail du {{bailDateDebut}} conclu entre {{agenceNom}} et {{locatairePrenom}} {{locataireNom}} pour le logement {{uniteDesignation}}, situé à {{proprieteAdresse}}, {{proprieteVille}}.</p>
<h2>Objet de l'avenant</h2>
<p>[À compléter : durée, loyer, charges ou autre modification.]</p>
<h2>Nouvelles conditions</h2>
<p>Loyer mensuel : {{loyerMensuel}} FCFA.<br>Date d'effet : {{dateEffetAvenant}}.</p>
<h2>Signatures</h2>
<p>Le bailleur : {{agenceNom}}<br>Le locataire : {{locatairePrenom}} {{locataireNom}}</p>
<p><em>Document de travail à relire et à valider avant toute signature.</em></p>
$modele$,
    20
  ),
  (
    'RELANCE_IMPAYE',
    'Courrier de relance',
    'Courrier de relance pour les loyers restant dus.',
    'BAIL',
    'Courrier',
    $modele$
<h1>{{agenceNom}}</h1>
<p>{{agenceAdresse}}, {{agenceVille}}<br>Tél. {{agenceTelephone}} — {{agenceEmail}}<br>CC {{agenceCC}} — RCCM {{agenceRCCM}}</p>
<hr>
<p>Référence : {{referenceDocument}}<br>{{agenceVille}}, le {{dateDuJour}}</p>
<p><strong>{{locatairePrenom}} {{locataireNom}}</strong><br>{{locataireAdresse}}</p>
<h1>Objet : relance pour loyers restant dus</h1>
<p>Madame, Monsieur,</p>
<p>Sauf erreur de notre part, le compte de votre logement {{uniteDesignation}} présente un reste à payer de <strong>{{montantTotalDu}} FCFA</strong>, soit {{montantTotalDuLettres}}.</p>
{{tableauImpayes}}
<p>Nous vous invitons à régulariser cette situation dans les meilleurs délais auprès de l'agence {{agenceNom}}, à {{agenceVille}}.</p>
<p>Si un accord de paiement a déjà été conclu, merci de ne pas tenir compte de ce courrier.</p>
<p>Veuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.</p>
<p>Pour {{agenceNom}}<br>La direction</p>
<p><strong>Modèle à faire valider par la directrice avant usage.</strong></p>
$modele$,
    30
  ),
  (
    'ATTESTATION_LOYER',
    'Attestation de loyer',
    'Attestation destinée à confirmer le loyer et l''occupation du logement.',
    'BAIL',
    'Courrier',
    $modele$
<h1>{{agenceNom}}</h1>
<p>{{agenceAdresse}}, {{agenceVille}}<br>Tél. {{agenceTelephone}} — {{agenceEmail}}</p>
<hr>
<h1>Attestation de loyer</h1>
<p><strong>Modèle à faire valider par la directrice avant usage.</strong></p>
<p>{{agenceVille}}, le {{dateDuJour}}</p>
<p>Je soussigné(e), représentant {{agenceNom}}, atteste que <strong>{{locatairePrenom}} {{locataireNom}}</strong> occupe le logement {{uniteDesignation}}, situé à {{proprieteAdresse}}, {{proprieteVille}}, dans le cadre d'un bail prenant effet le {{bailDateDebut}}.</p>
<p>Le loyer mensuel actuel est de <strong>{{loyerMensuel}} FCFA</strong>, soit {{loyerMensuelLettres}}.</p>
<p>Cette attestation est délivrée à l'intéressé(e) pour servir et valoir ce que de droit.</p>
<p>Pour {{agenceNom}}<br>La direction</p>
$modele$,
    40
  ),
  (
    'ATTESTATION_CAUTION',
    'Attestation de caution',
    'Attestation de versement de la caution.',
    'BAIL',
    'Courrier',
    $modele$
<h1>{{agenceNom}}</h1>
<p>{{agenceAdresse}}, {{agenceVille}}<br>Tél. {{agenceTelephone}} — {{agenceEmail}}</p>
<hr>
<h1>Attestation de caution</h1>
<p><strong>Modèle à faire valider par la directrice avant usage.</strong></p>
<p>{{agenceVille}}, le {{dateDuJour}}</p>
<p>Je soussigné(e), représentant {{agenceNom}}, atteste que <strong>{{locatairePrenom}} {{locataireNom}}</strong> a versé une caution de <strong>{{cautionMontant}} FCFA</strong> pour le logement {{uniteDesignation}}, situé à {{proprieteAdresse}}, {{proprieteVille}}.</p>
<p>Cette caution correspond à {{cautionMois}} mois de loyer.</p>
<p>Cette attestation est délivrée à l'intéressé(e) pour servir et valoir ce que de droit.</p>
<p>Pour {{agenceNom}}<br>La direction</p>
$modele$,
    50
  ),
  (
    'MANDAT_GESTION',
    'Contrat de mandat de gestion',
    'Modèle de mandat de gestion immobilière à compléter.',
    'MANDAT',
    'Contrat de mandat',
    $modele$
<h1>{{agenceNom}}</h1>
<p>{{agenceAdresse}}, {{agenceVille}}<br>Tél. {{agenceTelephone}} — {{agenceEmail}}<br>CC {{agenceCC}} — RCCM {{agenceRCCM}}</p>
<hr>
<h1>Contrat de mandat de gestion</h1>
<p><strong>Modèle à faire valider par la directrice avant usage.</strong></p>
<p>Fait à {{agenceVille}}, le {{dateDuJour}}.</p>
<p>Entre <strong>{{proprietairePrenom}} {{proprietaireNom}}</strong>, propriétaire, demeurant à {{proprietaireAdresse}}, ci-après désigné le mandant, et <strong>{{agenceNom}}</strong>, agence immobilière, ci-après désignée le mandataire.</p>
<h2>Bien concerné</h2>
<p>Le bien situé à {{proprieteAdresse}}, {{proprieteVille}}, désigné {{proprieteNom}} ({{proprieteCode}}).</p>
<h2>Durée et commission</h2>
<p>Durée du mandat : {{mandatDureeMois}} mois, du {{mandatDateDebut}} au {{mandatDateFin}}.<br>Commission de gestion : {{mandatCommission}} %.</p>
<h2>Missions confiées</h2>
<p>[À compléter par la directrice : gestion locative, encaissement, suivi des travaux, etc.]</p>
<h2>Clauses particulières</h2>
<p>[À compléter avant signature.]</p>
<h2>Signatures</h2>
<p>Le mandant : {{proprietairePrenom}} {{proprietaireNom}}<br>Le mandataire : {{agenceNom}}</p>
<p><em>Document de travail à relire et à valider avant toute signature.</em></p>
$modele$,
    60
  )
)
INSERT INTO document_templates
  (code, name, description, target_kind, category, content_html, default_content_html, sort_order)
SELECT code, name, description, target_kind, category, html, html, sort_order
FROM modeles
ON CONFLICT (code) DO NOTHING;

INSERT INTO document_template_versions (template_id, version, content_html, created_by)
SELECT template.id, 1, template.default_content_html, NULL
FROM document_templates template
WHERE NOT EXISTS (
  SELECT 1 FROM document_template_versions version
  WHERE version.template_id = template.id AND version.version = 1
);
