# agent-skills-setup V1 : tâches

- [x] T1 Logique pure (settings.ts) : étapes, validation, résolution poste/projet, textes, section de prompt
  - Vérif : `claude plugin test plugins/agent-skills-setup` (settings.test.ts rouge puis vert)
- [x] T2 Hooks (register.ts) : session.start (info si non configuré), skill.prompt/prompt.submit (étape active), turn.step (modèle), prompt.compose (dossier)
  - Vérif : register.test.ts + `claude plugin validate`
- [x] T3 Commande /agent-skills-setup : show, models, folder, project, reset
  - Vérif : test de `show` sur réglages vides et remplis
- [x] T4 Manifestes, marketplace.json, README, LICENSE MIT, CHANGELOG
  - Vérif : `claude plugin validate`, aucun motif interdit, messages de commit sans nom d outil d IA
- [ ] T5 Publication : dépôt public mekkiamiri/agent-skills-addons, push
  - Vérif : `/plugin marketplace add mekkiamiri/agent-skills-addons` puis install
