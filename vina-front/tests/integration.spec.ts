import {test,expect, type Page} from '@playwright/test';

async function mockBackend(page:Page, options:{member?:boolean;memberPrivilege?:"admin"|"editor"|"viewer";unconfigured?:boolean;taskForbidden?:boolean;anonymous?:boolean;expired?:boolean;mailFailure?:boolean;inviteNew?:boolean;linkExpired?:boolean;wrongInviteEmail?:boolean}={}){
  await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
  await page.route('https://fonts.gstatic.com/**',route=>route.abort());
  const requests:{path:string;method:string;body:any;token:string|undefined}[]=[];
  const user={id_utilisateur:options.member?2:1,nom_utilisateur:'Compte test VINA',email:'test@example.org',niveau_acces:'Lecteur',avatar:null,status:'offline'};
  const project={id_projet:1,id_utilisateur:1,nom_projet:'Projet de test VINA',description:'Projet fictif de vérification',key:'TEST',client:'Test',datedebut:'2026-11-01',date_fin:'2026-12-31',budget_prevu:100,status:'En cours',typologie:'Interne',sante:'Excellente',progress:0,membres_equipe:[2],my_privilege:options.member?(options.memberPrivilege??"editor"):"admin",member_privileges:{"1":"admin","2":options.memberPrivilege??"editor"} as Record<string,string>,resume_taches:{a_faire:1,en_cours:0,a_valider:0,termine:0,total:1}};
  const task={id_tache:1,id_projet:1,id_phase:1,id_role:null,title:'Tâche initiale',detail:'Vérifier la date',statut:'a_faire',priorite:'Moyenne',date_debut:null,date_fin:null,due_date:'fin novembre 2026',charge_estimee:null,role:null,subtasks:[]};
  const phases=[{id_phase:1,id_projet:1,nom_phase:'Phase initiale',date_debut:null,date_fin:null,statut:'À venir'}];
  const tasks=[task];
  const invitations:any[]=[];let registrationPayload:any=null;
  const inviteEmail=options.wrongInviteEmail?'other@example.org':options.inviteNew?'new@example.org':'test@example.org';
  const health={id_projet:1,sante:'orange',rule_version:'vina-rules-v1',calculated_at:'2026-11-02',events:[],limites:['Budget consommé non disponible.']};
  const alert={id_alerte:1,id_projet:1,type_alerte:'date_non_interpretable',entity_key:'tache:1',severity:'orange',regle_declenchante:'vina-rules-v1:date_non_interpretable',details:{date:'fin novembre 2026'},active:true,statut:'non_lue',date_declenchement:'2026-11-02T10:00:00Z'};
  let job:any=null;
  const jobs:any[]=[];
  if(!options.anonymous)await page.addInitScript(()=>localStorage.setItem('vina_token','test-jwt'));
  await page.routeWebSocket('**/api/v1/chat/ws/**',()=>{});
  await page.route('**/api/v1/**',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api/v1','');
    const method=req.method(),body=req.postDataJSON?.() ?? null;
    requests.push({path,method,body,token:req.headers()['authorization']});
    const respond=(data:unknown,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
    if(path==='/users/me')return respond(user);
    if(path==='/users/'&&method==='POST'){registrationPayload=body;return respond({email:body.email,message:'Un lien a été envoyé.'},202);}
    if(path==='/users/registration/inspect')return options.linkExpired?respond({detail:'Ce lien a expiré.'},410):respond({email:registrationPayload?.email||'new@example.org',nom_utilisateur:registrationPayload?.nom_utilisateur||'new-user',expires_at:'2026-11-03T10:00:00Z'});
    if(path==='/users/registration/complete'){Object.assign(user,{id_utilisateur:4,nom_utilisateur:registrationPayload?.nom_utilisateur||'new-user',email:registrationPayload?.email||'new@example.org',onboarding:body.answers,email_verified:true});if(registrationPayload?.invitation_token)project.membres_equipe.push(4);return respond({access_token:'new-user-jwt',user,joined_project_id:registrationPayload?.invitation_token?1:null,invitation_warning:null},201);}
    if(path==='/invitations/inspect')return options.linkExpired?respond({detail:'Cette invitation a expiré.'},410):respond({email:inviteEmail,project_name:project.nom_projet,inviter_name:'Créateur du projet',account_exists:!options.inviteNew,status:'pending'});
    if(path==='/invitations/accept')return respond({project_id:1,message:'Invitation acceptée'});
    if(path==='/users/me/mail-account')return respond({email:user.email,configured:true,source:method==='PUT'?'personal':'server'});
    if(path==='/projects/1/invitations'&&method==='GET')return respond(invitations);
    if(path==='/projects/1/invitations'&&method==='POST'){if(options.mailFailure)return respond({detail:'Gmail refuse l’envoi.'},502);const invite={id:1,id_projet:1,email:body.email,privilege:body.privilege??'viewer',status:'pending',sent_at:'2026-11-02T10:00:00Z',created_at:'2026-11-02T10:00:00Z',expires_at:'2026-11-09T10:00:00Z',accepted_at:null};invitations.push(invite);return respond(invite,201);}
    if(path==='/users/')return respond([user,{...user,id_utilisateur:user.id_utilisateur===1?2:1,nom_utilisateur:user.id_utilisateur===1?'Collaborateur test':'Créateur test',email:user.id_utilisateur===1?'collab@example.org':'owner@example.org'}]);
    if(path==='/users/login')return respond({access_token:'test-jwt',token_type:'bearer'});
    if(path==='/projects/')return respond(user.id_utilisateur===project.id_utilisateur||project.membres_equipe.includes(user.id_utilisateur)?[project]:[]);
    if(path==='/projects/1')return respond({...project,my_privilege:user.id_utilisateur===1?'admin':project.member_privileges[String(user.id_utilisateur)]??'viewer'});
    const privilegeMember=path.match(/^\/projects\/1\/members\/(\d+)\/privilege$/);
    if(privilegeMember&&method==='PATCH'){project.member_privileges[privilegeMember[1]]=body.privilege;return respond({member_id:Number(privilegeMember[1]),privilege:body.privilege});}
    const privilegeInvite=path.match(/^\/invitations\/(\d+)\/privilege$/);
    if(privilegeInvite&&method==='PATCH'){const target=invitations.find(i=>i.id===Number(privilegeInvite[1]));Object.assign(target,{privilege:body.privilege});return respond(target);}
    if(path==='/phases/project/1')return respond(phases);
    if(path==='/roles/projet/1')return respond([]);
    if(path==='/tasks/' && options.expired)return respond({detail:'Jeton expiré.'},401);
    if(path==='/tasks/' && options.taskForbidden)return respond({detail:'Accès refusé au projet.'},403);
    if(path==='/tasks/')return respond(tasks);
    if(path==='/tasks/1' && method==='PUT'){Object.assign(task,body);return respond(task);}
    if(path==='/tasks/1/status' && method==='PATCH'){task.statut=body.statut;return respond(task);}
    if(path==='/tasks/1/subtasks' && method==='POST'){const sub={id_soustache:1,id_tache:1,...body};(task.subtasks as any[]).push(sub);return respond(sub,201);}
    if(path==='/tasks/subtasks/1'&&method==='PUT'){const sub=(task.subtasks as any[])[0];Object.assign(sub,body);return respond(sub);}
    if(path==='/tasks/subtasks/1'&&method==='DELETE'){task.subtasks.splice(0);return route.fulfill({status:204});}
    if(path==='/framework/cadre-logique/projet/1')return respond({detail:'Cadre non défini'},404);
    if(path==='/framework/jalons/projet/1'||path==='/evaluations/indicateurs/project/1'||path==='/evaluations/risques/project/1'||path==='/evaluations/project/1'||path==='/chat/history/1')return respond([]);
    if(path==='/alerts/projects/1/health'||path==='/alerts/projects/1/refresh')return respond(health);
    if(path==='/alerts/projects/1')return respond([alert]);
    if(path==='/alerts/1/acknowledge'){alert.statut='traitee';return respond({statut:'traitee'});}
    if(path==='/ai/status')return respond({configured:!options.unconfigured,model:'Modèle de test'});
    if(path==='/ai/usage')return respond({generations:0,tokens_reported:0,usage_unknown:0,hourly_request_limit:20,inflight_limit:2});
    if(path==='/ai/projects/1/generations' && method==='GET')return respond([...jobs].reverse());
    if((path==='/ai/projects/1/generations'||path==='/ai/assistant') && method==='POST'){
      const kind=body.kind||'question';
      const plan=/plan de projet|plan complet/i.test(body.instructions||'');
      const question=/avancement|priorités|bonjour|quelles/i.test(body.instructions||'');
      const operations=plan?[
        {action:'create',entity:'phase',ref:'phase',data:{nom_phase:'Phase proposée IA'},reason:'Organiser la recette'},
        {action:'create',entity:'tache',ref:'task',data:{title:'Tâche proposée IA',id_phase:'$phase'},reason:'Vérifier les livrables'},
        {action:'create',entity:'soustache',data:{nom_soustache:'Sous-tâche proposée',id_tache:'$task'},reason:'Finaliser la vérification'}
      ]:question?[]:[{action:'update',entity:'tache',id:1,data:{title:'Tâche modifiée par IA',statut:'en_cours'},reason:'Demande du propriétaire'}];
      job={id:99+jobs.length,id_projet:1,kind,author_id:user.id_utilisateur,request_text:body.instructions||body.question||'',reply_to_id:body.reply_to_id||null,status:'ready',report_state:'Brouillon',created_at:'2026-11-02T10:00:00Z',error:null,usage:{total_tokens:100},applied_entities:null,validation_history:[],output:kind==='chat'?{titre:plan?'Plan de recette':'Synthèse de test',reponse:body.reply_to_id?'Je reprends le contexte de notre discussion.':'Le projet dispose de tâches ouvertes.',sources:['projet:1'],sections:[{titre:'Prochaines étapes',texte:'Préciser les livrables et organiser la recette.',sources:['projet:1']}],operations,suggestions:['Quelles sont les prochaines priorités ?'],limites:['Données déclaratives.']}:{titre:'Synthèse de test',sections:[{texte:'Le projet dispose de tâches ouvertes.',sources:['projet:1']}],limites:['Données déclaratives.']}};
      jobs.push(job);
      return respond({...job,status:'pending'},202);
    }
    const match=path.match(/^\/ai\/generations\/(\d+)(?:\/(sources|preview|apply))?$/);
    if(match){
      const target=jobs.find(item=>item.id===Number(match[1]));
      if(!target)return respond({detail:'Discussion introuvable'},404);
      if(!match[2])return respond(target);
      if(match[2]==='sources')return respond({project_ids:[1],sources:{'projet:1':{nom_projet:project.nom_projet,budget_prevu:100}}});
      const plan=target.output.operations?.[0]?.entity==='phase';
      if(match[2]==='preview')return respond({revision:'revision-test',warning:'Vérifiez les changements avant de confirmer.',changes:plan?[{source:'phase:2',action:'create',before:null,after:{nom_phase:'Phase proposée IA'}},{source:'tache:2',action:'create',before:null,after:{title:'Tâche proposée IA'}}]:[{source:'tache:1',action:'update',before:{title:task.title,statut:task.statut},after:{title:'Tâche modifiée par IA',statut:'en_cours'}}]});
      if(match[2]==='apply'){
        if(options.member&&options.memberPrivilege==='viewer')return respond({detail:'Consultation seule'},403);
        if(body.revision!=='revision-test')return respond({detail:'Aperçu requis'},409);
        if(plan){
          phases.push({id_phase:2,id_projet:1,nom_phase:'Phase proposée IA',date_debut:null,date_fin:null,statut:'À venir'});
          tasks.push({...task,id_tache:2,title:'Tâche proposée IA',id_phase:2});
          Object.assign(target,{status:'applied',applied_entities:[{type:'phase',id:2,action:'create'},{type:'tache',id:2,action:'create'}]});
        }else{Object.assign(task,{title:'Tâche modifiée par IA',statut:'en_cours'});Object.assign(target,{status:'applied',applied_entities:[{type:'tache',id:1,action:'update'}]});}
        return respond(target);
      }
    }
    if(path==='/ai/reports/99/transition'){job.report_state=body.action==='review'?'Relu':body.action==='validate'?'Validé':'Diffusé';return respond(job);}
    if(path==='/ai/reports/99/export')return route.fulfill({contentType:'application/pdf',headers:{'Content-Disposition':'attachment; filename="vina-rapport-99.pdf"'},body:'%PDF-1.4\n%%EOF'});
    return respond({detail:`Route de test non prévue ${method} ${path}`},500);
  });
  return requests;
}
async function openProject(page:Page){await page.goto('/');await page.getByRole('button',{name:/Projet de test VINA/}).click();await expect(page.getByRole('button',{name:/^Vues du projet/})).toBeVisible();}
async function tab(page:Page,name:string){const labels:Record<string,string>={kanban:'Kanban',indicateurs:'Indicateurs',risques:'Risques',evaluations:'Évaluations',assistant:'Chat VINA IA',rapports:'Rapports IA',alertes:'Alertes',evaluation:'Synthèse'};await page.getByRole('button',{name:/^Vues du projet/}).click();await page.getByRole('menuitemradio',{name:labels[name],exact:true}).click();}
async function sendChat(page:Page,text:string){await page.getByRole('textbox',{name:'Message à VINA IA'}).fill(text);await page.getByRole('button',{name:'Envoyer à VINA IA'}).click();await expect(page.getByRole('heading',{name:/Synthèse de test|Plan de recette/}).last()).toBeVisible();}

test('lecteur client : progression visible, planning et autres modules en consultation seule',async({page},info)=>{
  const requests=await mockBackend(page,{member:true,memberPrivilege:'viewer'});await openProject(page);
  await expect(page.getByLabel('Votre droit sur ce projet')).toContainText('Consultation seule');
  await expect(page.getByRole('button',{name:'Ajouter une phase',exact:true})).toBeHidden();
  await expect(page.getByRole('button',{name:'Modifier la tâche',exact:true})).toBeHidden();
  await expect(page.getByTitle('Ajouter une tâche dans À faire')).toBeHidden();
  await page.getByRole('button',{name:'Phase initiale',exact:false}).click();
  await expect(page.getByRole('button',{name:'Supprimer',exact:true})).toBeHidden();
  await expect(page.getByText('Tâche initiale',{exact:true})).toBeVisible();
  await tab(page,'risques');await expect(page.getByRole('button',{name:/Ajouter|Nouveau/})).toBeHidden();
  await tab(page,'indicateurs');await expect(page.getByRole('button',{name:/Ajouter|Nouveau/})).toBeHidden();
  await tab(page,'evaluations');await expect(page.getByRole('button',{name:/Nouvelle évaluation/})).toBeHidden();
  await tab(page,'alertes');await expect(page.getByRole('button',{name:'Marquer prise en compte'})).toBeHidden();
  await tab(page,'assistant');await expect(page.getByRole('textbox',{name:'Message à VINA IA'})).toBeHidden();
  await expect(page.getByText(/Votre accès Lecteur/)).toBeVisible();
  await tab(page,'kanban');await page.screenshot({path:`test-results/droits-lecteur-${info.project.name}.png`,fullPage:true});
  expect(requests.filter(r=>['POST','PUT','PATCH','DELETE'].includes(r.method))).toEqual([]);
});

test('éditeur : planning modifiable, équipe et autres écritures réservées aux administrateurs',async({page})=>{
  await mockBackend(page,{member:true,memberPrivilege:'editor'});await openProject(page);
  await expect(page.getByLabel('Votre droit sur ce projet')).toHaveText('Éditeur');
  await expect(page.getByRole('button',{name:'Ajouter une phase',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Modifier la tâche',exact:true})).toBeVisible();
  await expect(page.getByTitle("Gérer l'équipe du projet")).toBeDisabled();
  await tab(page,'risques');await expect(page.getByRole('button',{name:/Ajouter|Nouveau/})).toBeHidden();
  await tab(page,'rapports');await expect(page.getByRole('button',{name:'Préparer une proposition'})).toBeHidden();
});

test('éditeur : créer, renommer puis supprimer une sous-tâche depuis le Kanban',async({page})=>{
  const requests=await mockBackend(page,{member:true,memberPrivilege:'editor'});await openProject(page);
  await page.getByTitle('Ajouter une sous-tâche',{exact:true}).click();
  await page.getByPlaceholder('Nouvelle sous-tâche...',{exact:true}).fill('Vérifier le livrable');
  await page.getByPlaceholder('Nouvelle sous-tâche...',{exact:true}).press('Enter');
  await expect(page.getByText('Vérifier le livrable',{exact:true})).toBeVisible();
  await page.getByLabel('Modifier la sous-tâche Vérifier le livrable',{exact:true}).click();
  await page.getByLabel('Titre de la sous-tâche',{exact:true}).fill('Relire le livrable');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect(page.getByText('Relire le livrable',{exact:true})).toBeVisible();
  await page.getByLabel('Supprimer la sous-tâche Relire le livrable',{exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Supprimer',exact:true}).click();
  await expect(page.getByText('Relire le livrable',{exact:true})).toHaveCount(0);
  expect(requests.find(r=>r.method==='PUT'&&r.path==='/tasks/subtasks/1')?.body).toEqual({nom_soustache:'Relire le livrable',status_s:false});
  expect(requests.some(r=>r.method==='DELETE'&&r.path==='/tasks/subtasks/1')).toBeTruthy();
});

test('administrateur délégué : accès à la gestion de l’équipe',async({page})=>{
  const requests=await mockBackend(page,{member:true,memberPrivilege:'admin'});await openProject(page);
  await page.getByTitle("Gérer l'équipe du projet").click();
  const dialog=page.getByRole('dialog',{name:'Gestion de l’équipe du projet'});
  await expect(dialog.getByLabel('Adresse e-mail à inviter')).toBeVisible();
  await expect(dialog.getByLabel('Droit sur ce projet')).toHaveValue('viewer');
  await dialog.getByLabel('Droit sur ce projet').selectOption('editor');
  await dialog.getByLabel('Adresse e-mail à inviter').fill('new-editor@example.org');
  await dialog.getByRole('button',{name:'Envoyer l’invitation',exact:true}).click();
  await expect(dialog.getByText('new-editor@example.org',{exact:true})).toBeVisible();
  expect(requests.find(r=>r.method==='POST'&&r.path==='/projects/1/invitations')?.body.privilege).toBe('editor');
});

test('attribuer un droit à un membre accepté puis à une invitation en attente',async({page},info)=>{
  const requests=await mockBackend(page);await openProject(page);await page.getByTitle("Gérer l'équipe du projet").click();
  const dialog=page.getByRole('dialog',{name:'Gestion de l’équipe du projet'});
  await expect(dialog.getByText('Créateur · Admin',{exact:true})).toBeVisible();
  await dialog.getByLabel('Droit de Collaborateur test').selectOption('viewer');
  await expect(dialog.getByLabel('Droit de Collaborateur test')).toHaveValue('viewer');
  expect(requests.find(r=>r.method==='PATCH'&&r.path==='/projects/1/members/2/privilege')?.body).toEqual({privilege:'viewer'});
  await dialog.getByLabel('Adresse e-mail à inviter').fill('client@example.org');
  await dialog.getByRole('button',{name:'Envoyer l’invitation',exact:true}).click();
  await dialog.getByLabel('Droit pour l’invitation à client@example.org').selectOption('editor');
  await expect(dialog.getByLabel('Droit pour l’invitation à client@example.org')).toHaveValue('editor');
  await expect(page.getByRole('button',{name:'Fermer',exact:true})).toHaveCount(0,{timeout:6000});
  await dialog.getByLabel('Droit de Collaborateur test').scrollIntoViewIfNeeded();
  await page.screenshot({path:`test-results/droits-equipe-${info.project.name}.png`,fullPage:true});
});

test('menu des vues repliable et accessible au clavier',async({page},info)=>{
  await mockBackend(page);await openProject(page);
  const trigger=page.getByRole('button',{name:/^Vues du projet/});
  await expect(trigger).toHaveAttribute('aria-expanded','false');
  await trigger.click();await expect(page.getByRole('menuitemradio')).toHaveCount(8);
  const menuBounds=(await page.getByRole('menu',{name:'Vues du projet'}).boundingBox())!;
  expect(menuBounds.x).toBeGreaterThanOrEqual(0);expect(menuBounds.x+menuBounds.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({path:`test-results/menu-vues-${info.project.name}.png`,fullPage:true});
  await page.keyboard.press('Escape');await expect(trigger).toHaveAttribute('aria-expanded','false');await expect(trigger).toBeFocused();
  await trigger.press('ArrowDown');await page.keyboard.press('End');await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-label','Vues du projet : Synthèse');
  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('inviter par e-mail laisse le membre en attente sans ajout direct',async({page},info)=>{
  const requests=await mockBackend(page);await openProject(page);
  await page.getByRole('button',{name:'Gérer l’équipe',exact:false}).count().then(async count=>{if(count)await page.getByRole('button',{name:'Gérer l’équipe',exact:false}).click();else await page.getByTitle("Gérer l'équipe du projet").click();});
  const dialog=page.getByRole('dialog',{name:'Gestion de l’équipe du projet'});
  await dialog.getByLabel('Adresse e-mail à inviter').fill('invitee@example.org');
  await dialog.getByRole('button',{name:'Envoyer l’invitation',exact:true}).click();
  await expect(dialog.getByText('invitee@example.org',{exact:true})).toBeVisible();
  await expect(dialog.getByText(/En attente/)).toBeVisible();
  expect(requests.some(r=>r.method==='PUT'&&r.path==='/projects/1')).toBeFalsy();
  expect(requests.find(r=>r.path==='/projects/1/invitations'&&r.method==='POST')?.body).toEqual({email:'invitee@example.org',privilege:'viewer'});
  await page.screenshot({path:`test-results/invitation-equipe-${info.project.name}.png`,fullPage:true});
});

test('échec Gmail : aucune invitation annoncée comme envoyée',async({page})=>{
  await mockBackend(page,{mailFailure:true});await openProject(page);await page.getByTitle("Gérer l'équipe du projet").click();
  const dialog=page.getByRole('dialog',{name:'Gestion de l’équipe du projet'});
  await dialog.getByLabel('Adresse e-mail à inviter').fill('invitee@example.org');await dialog.getByRole('button',{name:'Envoyer l’invitation',exact:true}).click();
  await expect(dialog.getByRole('alert')).toHaveText('Gmail refuse l’envoi.');
  await expect(dialog.getByText('Aucune invitation envoyée.',{exact:true})).toBeVisible();
});

test('inscription : e-mail, fermeture du site, questionnaire puis création',async({page},info)=>{
  test.setTimeout(60000);
  const requests=await mockBackend(page,{anonymous:true});await page.goto('/');
  await page.getByRole('banner').getByRole('button',{name:/Créer un compte|Commencer|S’inscrire/}).count().then(async count=>{if(count)await page.getByRole('banner').getByRole('button',{name:/Créer un compte|Commencer|S’inscrire/}).first().click();else await page.getByRole('button',{name:'Commencer avec Vina',exact:true}).click();});
  await page.locator('input[autocomplete="username"]').fill('new-user');await page.locator('input[type="email"]').fill('new@example.org');
  await page.locator('input[autocomplete="new-password"]').first().fill('password-test-123');await page.locator('input[autocomplete="new-password"]').last().fill('password-test-123');
  await page.getByRole('button',{name:'Recevoir le lien d’inscription',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Vérifiez votre boîte mail'})).toBeVisible();
  expect(requests.some(r=>r.path==='/users/login'||r.path==='/users/registration/complete')).toBeFalsy();
  expect(await page.evaluate(()=>localStorage.getItem('vina_token'))).toBeNull();
  await page.goto('about:blank');await page.goto('/#registration=registration-test-token-123456789012345');
  const dialog=page.getByRole('dialog',{name:'Questionnaire d’inscription'});
  await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:/Lead Technique/}).click();
  await dialog.getByRole('button',{name:'Continuer',exact:true}).click();await dialog.getByRole('button',{name:/Santé Publique/}).click();
  await dialog.getByRole('button',{name:'Continuer',exact:true}).click();await dialog.getByRole('button',{name:/Optimiser le suivi/}).click();
  await dialog.getByRole('button',{name:'Continuer',exact:true}).click();
  expect(requests.some(r=>r.path==='/users/registration/complete')).toBeFalsy();
  await page.screenshot({path:`test-results/questionnaire-inscription-${info.project.name}.png`,fullPage:true});
  await dialog.getByRole('button',{name:'Créer mon compte VINA',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Questionnaire d’inscription'})).toHaveCount(0);
  const complete=requests.find(r=>r.path==='/users/registration/complete');
  expect(complete?.body.answers.role).toBe('Lead Technique / Architecte');expect(complete?.body.answers.projectDomain).toBe('Santé Publique & Médico-social');
  expect(await page.evaluate(()=>localStorage.getItem('vina_token'))).toBe('new-user-jwt');
  await page.reload();await page.getByRole('button',{name:'Paramètres du profil',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Rôle professionnel',exact:true})).toHaveValue('Lead Technique / Architecte');
});

test('lien d’invitation existant accepté automatiquement au retour',async({page})=>{
  const requests=await mockBackend(page);await page.goto('/#invitation=invitation-test-token-123456789012345');
  await expect(page.getByRole('button',{name:/Projet de test VINA/})).toBeVisible();
  expect(requests.filter(r=>r.path==='/invitations/accept')).toHaveLength(1);
  expect(await page.evaluate(()=>location.hash)).toBe('');
});

test('invitation sans compte conserve l’adresse et le lien à l’inscription',async({page})=>{
  const requests=await mockBackend(page,{anonymous:true,inviteNew:true});await page.goto('/#invitation=invitation-test-token-123456789012345');
  const email=page.locator('input[type="email"]');await expect(email).toHaveValue('new@example.org');await expect(email).toHaveAttribute('readonly','');
  await page.locator('input[autocomplete="username"]').fill('new-user');await page.locator('input[autocomplete="new-password"]').first().fill('password-test-123');await page.locator('input[autocomplete="new-password"]').last().fill('password-test-123');
  await page.getByRole('button',{name:'Recevoir le lien d’inscription',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Vérifiez votre boîte mail'})).toBeVisible();
  expect(requests.find(r=>r.path==='/users/'&&r.method==='POST')?.body.invitation_token).toBe('invitation-test-token-123456789012345');
  expect(requests.some(r=>r.path==='/invitations/accept')).toBeFalsy();
});

test('liens expirés ne créent pas d’accès',async({page})=>{
  const requests=await mockBackend(page,{anonymous:true,linkExpired:true});await page.goto('/#registration=registration-test-token-123456789012345');
  await expect(page.getByRole('alert')).toContainText('expiré');await expect(page.getByRole('dialog',{name:'Questionnaire d’inscription'})).toHaveCount(0);
  expect(requests.some(r=>r.path==='/users/registration/complete')).toBeFalsy();
});

test('une invitation pour une autre adresse demande le bon compte',async({page})=>{
  const requests=await mockBackend(page,{wrongInviteEmail:true});await page.goto('/#invitation=invitation-test-token-123456789012345');
  await expect(page.getByRole('button',{name:'Changer de compte',exact:true})).toBeVisible();
  expect(requests.some(r=>r.path==='/invitations/accept')).toBeFalsy();
  await page.getByRole('button',{name:'Changer de compte',exact:true}).click();
  await expect(page.locator('input[autocomplete="username"]')).toHaveValue('other@example.org');
  expect(await page.evaluate(()=>localStorage.getItem('vina_token'))).toBeNull();
});

test('authentification VINA et conservation des dates textuelles',async({page})=>{
  const requests=await mockBackend(page);await openProject(page);
  await expect(page.getByText('fin novembre 2026',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Modifier la tâche',exact:true}).click();
  const input=page.getByPlaceholder('Ex. 02/11/2026 ou fin novembre');
  await expect(input).toHaveValue('fin novembre 2026');await input.fill('02/12/2026');
  await page.getByLabel('Début de la tâche',{exact:true}).fill('début novembre');
  await page.getByLabel('Fin de la tâche',{exact:true}).fill('30/11/2026');
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await expect.poll(()=>requests.find(r=>r.path==='/tasks/1'&&r.method==='PUT')?.body.due_date).toBe('02/12/2026');
  expect(requests.find(r=>r.path==='/tasks/1'&&r.method==='PUT')?.body.date_debut).toBe('début novembre');
  expect(requests.find(r=>r.path==='/tasks/1'&&r.method==='PUT')?.body.date_fin).toBe('30/11/2026');
  expect(requests.every(r=>r.token==='Bearer test-jwt')).toBeTruthy();
  expect(requests.some(r=>r.path.startsWith('/auth/'))).toBeFalsy();
});

test('modifications IA : aperçu sans écriture, annulation puis application dans le Kanban',async({page})=>{
  const requests=await mockBackend(page);await openProject(page);await tab(page,'assistant');
  await sendChat(page,'Passe la tâche initiale en cours et renomme-la.');
  const apply=page.getByRole('button',{name:'Valider et appliquer au projet'});
  await expect(apply).toBeDisabled();
  await page.getByRole('button',{name:'Vérifier l’aperçu des modifications'}).click();
  await expect(page.getByRole('region',{name:'Aperçu des modifications'})).toBeVisible();
  expect(requests.some(r=>r.path.endsWith('/apply'))).toBeFalsy();
  await apply.click();await page.getByRole('dialog').getByRole('button',{name:'Annuler',exact:true}).click();
  expect(requests.some(r=>r.path.endsWith('/apply'))).toBeFalsy();
  await apply.click();await page.getByRole('dialog').getByRole('button',{name:'Appliquer au projet',exact:true}).click();
  await expect(page.getByText('Modifications appliquées au projet',{exact:true})).toBeVisible();
  expect(requests.find(r=>r.path.endsWith('/apply'))?.body.revision).toBe('revision-test');
  await tab(page,'kanban');await expect(page.locator('[data-column-id="in_progress"]').getByText('Tâche modifiée par IA',{exact:true})).toBeVisible();
});

test('mode sombre harmonisé sur les vues et les formulaires',async({page},info)=>{
  await mockBackend(page);await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('button',{name:/Projet de test VINA/})).toBeVisible();
  await page.screenshot({path:`test-results/sombre-portefeuille-${info.project.name}.png`,fullPage:true});
  await page.getByRole('button',{name:/Projet de test VINA/}).click();
  await expect(page.getByRole('button',{name:/^Vues du projet/})).toBeVisible();
  await page.screenshot({path:`test-results/sombre-kanban-${info.project.name}.png`,fullPage:true});
  await page.getByRole('button',{name:'Modifier la tâche',exact:true}).click();
  const input=page.getByLabel('Début de la tâche',{exact:true});
  expect(await input.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(16, 28, 46)');
  await page.screenshot({path:`test-results/sombre-formulaire-${info.project.name}.png`,fullPage:true});
  await page.getByRole('button',{name:'Annuler',exact:true}).click();
  for(const name of ['assistant','rapports','alertes','indicateurs','risques','evaluations']){
    await tab(page,name);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }
  await tab(page,'assistant');
  await expect(page.getByRole('button',{name:'Faire le point',exact:true})).toBeEnabled();
  await page.locator('.vina-page-enter').evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished)));
  await page.screenshot({path:`test-results/sombre-ia-${info.project.name}.png`,fullPage:true});
  await page.getByRole('button',{name:'Menu du profil',exact:true}).click();
  await page.getByRole('button',{name:'Paramétrage du projet',exact:true}).click();
  await expect(page.getByRole('heading',{name:/Paramétrage du Projet/})).toBeVisible();
  await page.screenshot({path:`test-results/sombre-parametres-${info.project.name}.png`,fullPage:true});
});

test('plan IA consulté puis appliqué une fois et projet rechargé',async({page},info)=>{
  const requests=await mockBackend(page);await openProject(page);await tab(page,'assistant');
  await sendChat(page,'Propose un plan de projet complet.');
  await expect(page.getByText('Phase proposée IA',{exact:true}).first()).toBeVisible();
  expect(requests.filter(r=>r.path.endsWith('/apply')).length).toBe(0);
  await page.getByRole('button',{name:'Vérifier l’aperçu des modifications'}).click();
  await page.getByRole('button',{name:'Valider et appliquer au projet'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Appliquer au projet',exact:true}).click();
  await expect(page.getByText('Modifications appliquées au projet',{exact:true})).toBeVisible();
  expect(requests.filter(r=>r.path.endsWith('/apply')).length).toBe(1);
  await tab(page,'kanban');await expect(page.getByText('Tâche proposée IA',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('.vina-page-enter').evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished)));
  await page.screenshot({path:`test-results/vina-${info.project.name}.png`,fullPage:true});
});

test('un éditeur peut proposer et appliquer les actions du planning',async({page})=>{
  await mockBackend(page,{member:true});await openProject(page);await tab(page,'assistant');
  await sendChat(page,'Propose un plan de projet complet.');
  await page.getByRole('button',{name:'Vérifier l’aperçu des modifications'}).click();
  await page.getByRole('button',{name:'Valider et appliquer au projet'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Appliquer au projet',exact:true}).click();
  await expect(page.getByText('Modifications appliquées au projet',{exact:true})).toBeVisible();
});

test('discussion IA : accès depuis le chat, suivi du contexte, historique et nouveau fil',async({page},info)=>{
  const requests=await mockBackend(page);await openProject(page);
  if(info.project.name==='mobile')await page.getByRole('button',{name:'Ouvrir le Chat et Planning'}).click();
  await page.getByRole('button',{name:'VINA IA',exact:true}).click();
  await expect(page.getByRole('region',{name:'Chat VINA IA'})).toBeVisible();
  await expect(page.getByLabel('Que souhaitez-vous préparer ?')).toHaveCount(0);
  await page.getByRole('button',{name:'Faire le point',exact:true}).click();
  expect(requests.filter(r=>r.path==='/ai/projects/1/generations'&&r.method==='POST')).toHaveLength(0);
  const composer=page.getByRole('textbox',{name:'Message à VINA IA'});
  await composer.fill('Quel est l’avancement du projet ?');await composer.press('Shift+Enter');
  await expect(composer).toHaveValue('Quel est l’avancement du projet ?\n');
  await composer.press('Enter');
  await expect(page.getByRole('heading',{name:'Synthèse de test',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Prochaines étapes',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Valider et appliquer au projet'})).toHaveCount(0);
  await sendChat(page,'Et quelles sont les prochaines priorités ?');
  await expect(page.getByText('Je reprends le contexte de notre discussion.',{exact:true})).toBeVisible();
  const posts=requests.filter(r=>r.path==='/ai/projects/1/generations'&&r.method==='POST');
  expect(posts.length).toBe(2);expect(posts[0].body.kind).toBe('chat');expect(posts[1].body.reply_to_id).toBe(99);
  expect(requests.some(r=>r.path.endsWith('/apply'))).toBeFalsy();
  await page.locator('.vina-page-enter').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await expect(page.getByRole('heading',{name:'Synthèse de test',exact:true}).last()).toBeInViewport();
  await page.screenshot({path:`test-results/chat-ia-${info.project.name}.png`,fullPage:true});
  const input=page.getByRole('textbox',{name:'Message à VINA IA'});
  const bounds=(await input.boundingBox())!;
  expect(bounds.y+bounds.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await tab(page,'kanban');await tab(page,'assistant');
  await expect(page.getByText('Je reprends le contexte de notre discussion.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Nouvelle discussion IA'}).click();
  await expect(page.getByRole('article',{name:'Votre message',exact:true})).toHaveCount(0);
  await sendChat(page,'Bonjour VINA, quelles sont les priorités ?');
  expect(requests.filter(r=>r.path==='/ai/projects/1/generations'&&r.method==='POST').at(-1)?.body.reply_to_id).toBeUndefined();
  await page.getByRole('button',{name:'Historique des discussions IA'}).click();
  await page.getByRole('button',{name:/Et quelles sont les prochaines priorités/}).click();
  await expect(page.getByRole('article',{name:'Votre message',exact:true})).toHaveCount(2);
  await page.getByRole('button',{name:'Basculer le thème clair / sombre'}).click();
  await page.screenshot({path:`test-results/chat-ia-clair-${info.project.name}.png`,fullPage:true});
});

test('rapports : validation obligatoire et téléchargement authentifié',async({page})=>{
  const requests=await mockBackend(page);await openProject(page);await tab(page,'rapports');
  await page.getByRole('button',{name:'Préparer une proposition'}).click();
  await expect(page.getByText('Synthèse de test',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'PDF',exact:true})).toHaveCount(0);
  for(const name of ['Marquer relu','Valider le rapport']){
    await page.getByRole('button',{name,exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Confirmer',exact:true}).click();
  }
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'PDF',exact:true}).click();
  expect((await download).suggestedFilename()).toBe('vina-rapport-99.pdf');
  expect(requests.find(r=>r.path.endsWith('/export'))?.token).toBe('Bearer test-jwt');
});

test('alertes du serveur acquittées sans masquer leur cause',async({page})=>{
  await mockBackend(page);await openProject(page);await tab(page,'alertes');
  await expect(page.getByRole('heading',{name:'Santé : orange'})).toBeVisible();
  await page.getByRole('button',{name:'Marquer prise en compte'}).click();
  await expect(page.getByText(/La cause reste active/)).toBeVisible();
});

test('absence de clé IA : génération désactivée',async({page})=>{
  await mockBackend(page,{unconfigured:true});await openProject(page);await tab(page,'assistant');
  await expect(page.getByRole('button',{name:'Envoyer à VINA IA'})).toBeDisabled();
  await expect(page.getByText(/L’IA n’est pas encore configurée/)).toBeVisible();
});

test('un 403 ne détruit pas la session utilisateur',async({page})=>{
  await mockBackend(page,{taskForbidden:true});await page.goto('/');
  await page.getByRole('button',{name:/Projet de test VINA/}).click();
  await expect(page.getByText('Accès refusé au projet.',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('vina_token'))).toBe('test-jwt');
});

test('un jeton expiré renvoie à la connexion sans chargement infini',async({page})=>{
  await mockBackend(page,{expired:true});await page.goto('/');
  await page.getByRole('button',{name:/Projet de test VINA/}).click();
  await expect(page.getByRole('button',{name:'Se connecter à Vina',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('vina_token'))).toBeNull();
});

test('connexion avec le contrat utilisateur du backend VINA',async({page})=>{
  const requests=await mockBackend(page,{anonymous:true});await page.goto('/');
  await page.getByRole('banner').getByRole('button',{name:'Se connecter',exact:true}).click();
  await page.locator('input[autocomplete="username"]').fill('compte_test');
  await page.locator('input[autocomplete="current-password"]').fill('mot-de-passe-test');
  await page.getByRole('button',{name:'Se connecter à Vina',exact:true}).click();
  await expect(page.getByRole('button',{name:/Projet de test VINA/})).toBeVisible();
  expect(requests.find(r=>r.path==='/users/login')?.body).toEqual({login:'compte_test',motdepasse:'mot-de-passe-test'});
});

test('assistant de portefeuille en lecture seule avec sources',async({page})=>{
  const requests=await mockBackend(page);await page.goto('/');
  await page.getByRole('button',{name:'Assistant IA du portefeuille'}).click();
  const dialog=page.getByRole('dialog',{name:'Assistant de portefeuille'});
  await dialog.getByLabel('Projet de test VINA').check();await dialog.getByLabel('Question',{exact:true}).fill('Quelles tâches restent ouvertes ?');
  await dialog.getByRole('button',{name:'Interroger le portefeuille'}).click();
  await expect(dialog.getByText('Le projet dispose de tâches ouvertes.',{exact:true})).toBeVisible();
  await dialog.getByText('Données et références utilisées').click();await expect(dialog.getByRole('heading',{name:'projet:1',exact:true})).toBeVisible();
  expect(requests.find(r=>r.path==='/ai/assistant')?.body.project_ids).toEqual([1]);
  expect(requests.some(r=>r.path.endsWith('/apply'))).toBeFalsy();
});

test('glisser-déposer fluide et annulation sans mutation',async({page},info)=>{
  test.skip(info.project.name==='mobile','Vérification du pointeur souris sur ordinateur.');
  const requests=await mockBackend(page);await openProject(page);
  const header=page.locator('[data-task-card-id="1"]').getByTitle('Cliquez et déplacez pour glisser cette tâche');
  const source=(await header.boundingBox())!;
  const column=page.locator('[data-column-id="in_progress"]');
  const target=(await column.boundingBox())!;
  await page.mouse.move(source.x+35,source.y+15);await page.mouse.down();
  await page.mouse.move(target.x+80,target.y+100,{steps:12});
  await expect(page.locator('body')).toHaveClass(/vina-is-dragging/);
  await page.mouse.up();
  await expect.poll(()=>requests.filter(r=>r.path==='/tasks/1/status').length).toBe(1);
  await expect(column.locator('[data-task-card-id="1"]')).toBeVisible();
  const next=(await header.boundingBox())!;
  await page.mouse.move(next.x+30,next.y+14);await page.mouse.down();
  await page.mouse.move(next.x+50,next.y+50,{steps:6});
  await page.keyboard.press('Escape');await page.mouse.up();
  await expect(page.locator('body')).not.toHaveClass(/vina-is-dragging/);
  expect(requests.filter(r=>r.path==='/tasks/1/status').length).toBe(1);
});

test('navigation au clavier, thème et mouvements réduits',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await mockBackend(page);await openProject(page);
  const profile=page.getByRole('button',{name:'Menu du profil',exact:true});
  await profile.click();await expect(profile).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');await expect(profile).toHaveAttribute('aria-expanded','false');
  await expect(profile).toBeFocused();
  await page.getByRole('button',{name:'Basculer le thème clair / sombre'}).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  const card=await page.locator('[data-task-card-id="1"]').boundingBox();
  expect(card!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
