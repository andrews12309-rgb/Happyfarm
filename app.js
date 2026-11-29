(() => {
  const SEASONS = [
    { name: 'Primavera', icon: '🌷', emoji: '🌼', next: '☀️ Verão', color: '#78b968', copy: 'A estação perfeita para florescer. Aproveite o bônus de crescimento!' },
    { name: 'Verão', icon: '☀️', emoji: '🍉', next: '🍂 Outono', color: '#e9b65c', copy: 'Dias quentinhos! Regue suas plantinhas e elas vão agradecer.' },
    { name: 'Outono', icon: '🍂', emoji: '🍄', next: '❄️ Inverno', color: '#c88c54', copy: 'Tempo de colher os frutos e guardar sementes para o frio.' },
    { name: 'Inverno', icon: '❄️', emoji: '☃️', next: '🌷 Primavera', color: '#7faec3', copy: 'O campo descansa. Escolha cultivos resistentes ao frio.' }
  ];
  const CROPS = [
    { id:'carrot', name:'Cenoura', emoji:'🥕', cost:12, grow:120000, yield:3, sell:14, season:0, quality:'Crocante' },
    { id:'tomato', name:'Tomate', emoji:'🍅', cost:18, grow:180000, yield:4, sell:19, season:1, quality:'Saboroso' },
    { id:'strawberry', name:'Morango', emoji:'🍓', cost:25, grow:240000, yield:3, sell:27, season:0, quality:'Docinho' },
    { id:'corn', name:'Milho', emoji:'🌽', cost:20, grow:210000, yield:5, sell:16, season:1, quality:'Dourado' },
    { id:'pumpkin', name:'Abóbora', emoji:'🎃', cost:30, grow:300000, yield:3, sell:35, season:2, quality:'Gigante' },
    { id:'flower', name:'Girassol', emoji:'🌻', cost:16, grow:150000, yield:2, sell:22, season:2, quality:'Radiante' },
    { id:'radish', name:'Rabanete', emoji:'🌱', cost:10, grow:90000, yield:3, sell:12, season:3, quality:'Resistente' },
    { id:'blueberry', name:'Mirtilo', emoji:'🫐', cost:28, grow:270000, yield:4, sell:31, season:3, quality:'Raro' }
  ];
  const now = Date.now();
  const freshState = () => ({ coins:1280, gems:12, xp:240, level:4, selected:'carrot', harvests:24, mission:1, seasonStarted:now, plantedCount:0, stolenToday:0, plotCount:12, crops:[
    {crop:'carrot',planted:now-220000,readyAt:now-10000,watered:true},
    {crop:'tomato',planted:now-260000,readyAt:now-15000,watered:true},
    {crop:'strawberry',planted:now-90000,readyAt:now+150000,watered:false},
    {crop:'corn',planted:now-100000,readyAt:now+110000,watered:true},
    {crop:'flower',planted:now-170000,readyAt:now-2000,watered:false},
    {crop:'carrot',planted:now-30000,readyAt:now+90000,watered:true},
    null,null,null,null,null,null
  ] });
  let state;
  try { const saved = JSON.parse(localStorage.getItem('fazendinha-feliz-v1')); state = saved && Array.isArray(saved.crops) ? {...freshState(),...saved} : freshState(); }
  catch { state = freshState(); }
  let activeModalAction = null;
  let selectedView = 'farm';
  const $ = id => document.getElementById(id);
  const fmt = n => Math.floor(n).toLocaleString('pt-BR');
  const cropById = id => CROPS.find(c => c.id === id);
  const seasonIndex = () => Math.floor((Date.now() - state.seasonStarted) / (7 * 86400000)) % 4;
  const seasonDay = () => Math.floor((Date.now() - state.seasonStarted) / 86400000) % 7 + 1;
  const inSeason = crop => crop.season === seasonIndex();
  const save = () => localStorage.setItem('fazendinha-feliz-v1', JSON.stringify(state));
  const toast = (msg, error=false) => { const el=document.createElement('div'); el.className='toast'+(error?' error':''); el.textContent=msg; $('toastStack').appendChild(el); setTimeout(()=>el.remove(),3200); };
  function updateHeader(){
    const s=SEASONS[seasonIndex()]; $('seasonBadge').textContent=`${s.icon} ${s.name}`; $('seasonName').textContent=s.name; $('seasonArt').textContent=s.icon; $('seasonCopy').textContent=s.copy; $('nextSeason').textContent=s.next;
    $('dateText').textContent=`Dia ${seasonDay()} da ${s.name}`; $('calendarMonth').textContent=`${s.name.toUpperCase()} · ANO ${Math.floor((Date.now()-state.seasonStarted)/(28*86400000))+1}`; $('calendarDays').textContent=`DIA ${seasonDay()} DE 7`;
    $('seasonProgress').style.width=`${Math.round((seasonDay()-1)/7*100)}%`; $('seasonCountdown').textContent=`${8-seasonDay()} ${8-seasonDay()===1?'dia restante':'dias restantes'}`;
    document.querySelectorAll('.wheel-season').forEach((el,i)=>el.classList.toggle('active',i===seasonIndex()));
    $('calendarMonth').style.color=s.color; $('clockText').textContent=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' · tempo bom';
    $('weatherTitle').textContent=seasonIndex()===3?'Friozinho gostoso':'Dia de sol'; $('weatherSub').textContent=seasonIndex()===3?'um bom chá e uma manta':'ótimo para plantar!';
  }
  function updateHUD(){
    $('coins').textContent=fmt(state.coins); $('gems').textContent=fmt(state.gems); $('level').textContent=state.level; $('xpBar').style.width=`${Math.min(100,(state.xp%400)/4)}%`; $('xpText').textContent=`${state.xp%400} / 400 XP`;
    $('plotCount').textContent=state.plotCount; $('missionCount').textContent=`${Math.min(3,state.mission)}/3`; $('missionBar').style.width=`${Math.min(100,state.mission/3*100)}%`; $('harvestTotal').textContent=`${state.harvests} itens`;
  }
  function plotLabel(plot){
    if(!plot) return 'Canteiro vazio — toque para plantar';
    const crop=cropById(plot.crop); const remaining=plot.readyAt-Date.now();
    if(plot.dead) return `${crop.name} murchou — toque para limpar`;
    if(remaining<=0){const overdue=Date.now()-plot.readyAt; return overdue>0?`${crop.name} pronta para colher`:`${crop.name} pronta`}
    return `${crop.name} — pronta em ${Math.ceil(remaining/60000)} min`;
  }
  function renderFarm(){
    const grid=$('farmGrid'); grid.innerHTML='';
    for(let i=0;i<state.plotCount;i++){
      const p=state.crops[i]; const cell=document.createElement('button'); cell.className='plot'+(!p?' empty':''); cell.setAttribute('aria-label',plotLabel(p)); cell.dataset.index=i;
      if(!p){cell.innerHTML='<span class="plot-plant">＋</span>';cell.title='Plantar';}
      else if(p.dead){cell.innerHTML=`<span class="plot-plant">🥀</span><span class="plot-status dead">✕</span>`;cell.title=plotLabel(p);}
      else {
        const crop=cropById(p.crop),remaining=p.readyAt-Date.now(),ready=remaining<=0;
        let plantEmoji=crop.emoji;
        if(!ready){const stages=remaining>crop.grow*.65?'🌱':remaining>crop.grow*.3?'🌿':crop.emoji;plantEmoji=stages;}
        cell.innerHTML=`${p.watered?'<span class="plot-water"></span>':''}<span class="plot-plant">${plantEmoji}</span>${ready?'<span class="plot-status ready">✨</span>':`<span class="plot-status ${p.watered?'thirsty':''}">${p.watered?'💧':'⏳'}</span>`}${!ready?`<span class="plot-timer">${Math.max(1,Math.ceil(remaining/60000))} min</span>`:''}`;
        cell.title=plotLabel(p);
      }
      cell.addEventListener('click',()=>onPlotClick(i));grid.appendChild(cell);
    }
  }
  function renderSeeds(){
    const list=$('seedList'); list.innerHTML='';
    CROPS.slice(0,5).forEach(c=>{const btn=document.createElement('button');btn.className='seed-card'+(state.selected===c.id?' selected':''); btn.innerHTML=`<span class="seed-art">${c.emoji}</span><b>${c.name}</b><small>⏱ ${Math.round(c.grow/60000)} min</small><span class="seed-cost">🪙 ${c.cost}</span>`;btn.title=`${c.name}: ${c.quality} · ${inSeason(c)?'na estação certa':'fora da estação'}`;btn.addEventListener('click',()=>{state.selected=c.id;renderSeeds();toast(`${c.name} selecionada! Escolha um canteiro vazio.`)});list.appendChild(btn);});
  }
  function onPlotClick(i){
    const p=state.crops[i];
    if(!p){plant(i);return;}
    if(p.dead){state.crops[i]=null;save();renderFarm();toast('Canteiro limpinho! Já pode plantar de novo.');return;}
    if(Date.now()>=p.readyAt){harvest(i);return;}
    showCrop(i);
  }
  function plant(i){
    const crop=cropById(state.selected); if(!crop){showSeedPicker(i);return;}
    if(state.coins<crop.cost){toast('Moedinhas insuficientes para essa sementinha.',true);return;}
    state.coins-=crop.cost; state.plantedCount++;
    const offSeason=!inSeason(crop); const duration=crop.grow*(offSeason?1.65:1)*(seasonIndex()===0&&crop.season===0?.8:1);
    state.crops[i]={crop:crop.id,planted:Date.now(),readyAt:Date.now()+duration,watered:false,offSeason}; save(); updateHUD();renderFarm();
    toast(offSeason?`${crop.name} plantado fora da estação — vai demorar mais e render menos!`:`${crop.name} plantada! Vai crescer rapidinho 🌱`);
  }
  function harvest(i,stolen=false){
    const p=state.crops[i];if(!p||p.dead||Date.now()<p.readyAt)return;
    const crop=cropById(p.crop); const off=p.offSeason||!inSeason(crop); const amount=Math.max(1,crop.yield-(off?1:0)+(p.watered?1:0)); const quality=off?'Simples':crop.quality;
    state.coins+=amount*crop.sell;state.xp+=15;state.harvests+=amount;state.mission=Math.min(3,state.mission+1);state.crops[i]=null;
    if(state.xp>=state.level*400){state.level++;state.gems+=2;toast(`✨ Subiu para o nível ${state.level}! +2 cristais`);}
    save();updateHUD();renderFarm();renderSeeds();
    if(stolen) toast(`🦊 O Astuto levou ${amount} ${crop.name.toLowerCase()}! Mas deixou ${Math.round(crop.sell*amount*.6)} moedinhas.`);
    else toast(`Colheita linda! +${amount} ${crop.name.toLowerCase()} · ${quality} · +${amount*crop.sell} moedas 🪙`);
    if(state.mission===3) setTimeout(()=>toast('🎁 Missão concluída! Recompensa: 80 moedinhas'),500);
  }
  function showCrop(i){
    const p=state.crops[i],crop=cropById(p.crop),ready=Date.now()>=p.readyAt; const left=Math.max(0,p.readyAt-Date.now());
    openModal(`<h2>${crop.emoji} ${crop.name}</h2><p class="modal-sub">${ready?'Está no ponto! Colha antes que murche.':'Sua plantinha está crescendo feliz.'}</p><div class="crop-detail"><span>${ready?crop.emoji:'🌿'}</span><div><b>${ready?'Prontinha para a colheita!':'Crescendo com carinho'}</b><small>${ready?'Colha agora para receber sua recompensa.':`Falta ${Math.ceil(left/60000)} minuto(s) para colher.`}</small></div></div><div class="detail-stats"><span><b>${crop.yield-(p.offSeason?1:0)+(p.watered?1:0)} un.</b>Rendimento</span><span><b>${p.offSeason?'Comum':crop.quality}</b>Qualidade</span><span><b>${p.watered?'Regadinha':'Precisa de água'}</b>Cuidado</span></div>${ready?'<button class="modal-action" id="modalHarvest">🧺 Colher agora</button>':`<button class="modal-action" id="modalWater">💧 ${p.watered?'Já foi regada!':'Regar e acelerar'}</button>`}`);
    $('modalHarvest')?.addEventListener('click',()=>{closeModal();harvest(i)});
    $('modalWater')?.addEventListener('click',()=>{if(!p.watered){p.watered=true;p.readyAt=Math.max(Date.now(),p.readyAt-25000);save();renderFarm();toast('Um golinho de água! Crescimento acelerado 💧')}closeModal()});
  }
  function showSeedPicker(i){openModal(`<h2>🌱 Escolha uma sementinha</h2><p class="modal-sub">Cada cultivo tem sua estação favorita. Na estação certa, cresce melhor!</p><div class="modal-grid">${CROPS.map(c=>`<button class="modal-crop" data-crop="${c.id}"><span>${c.emoji}</span><span><b>${c.name}</b><small>${Math.round(c.grow/60000)} min · ${c.season===seasonIndex()?'Na estação!':'Fora da estação'}</small></span><em>🪙 ${c.cost}</em></button>`).join('')}</div>`);
    document.querySelectorAll('[data-crop]').forEach(btn=>btn.addEventListener('click',()=>{state.selected=btn.dataset.crop;closeModal();if(i!==null)plant(i);else{renderSeeds();toast(`${cropById(state.selected).name} selecionada! Escolha um canteiro vazio.`)}}));
  }
  function openModal(html){$('modalContent').innerHTML=html;$('modalBackdrop').hidden=false;document.body.style.overflow='hidden';}
  function closeModal(){$('modalBackdrop').hidden=true;document.body.style.overflow='';}
  function shop(){openModal(`<h2>🧺 Mercadinho do Vale</h2><p class="modal-sub">Sementes fresquinhas e ferramentas para sua fazenda.</p><div class="shop-grid">${CROPS.map(c=>`<div class="shop-row"><span>${c.emoji}</span><div><b>Sementes de ${c.name}</b><small>${Math.round(c.grow/60000)} min · ${SEASONS[c.season].name}</small></div><button data-buy="${c.id}">🪙 ${c.cost}</button></div>`).join('')}<div class="shop-row"><span>🪴</span><div><b>Mais um canteiro</b><small>Amplie sua hortinha</small></div><button id="buyPlot">🪙 350</button></div></div>`);
    document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const c=cropById(b.dataset.buy);if(state.coins<c.cost){toast('Moedinhas insuficientes.',true);return;}state.coins-=c.cost;state.selected=c.id;save();updateHUD();renderSeeds();toast(`Sementes de ${c.name} compradas!`)});
    $('buyPlot').onclick=()=>{if(state.coins<350){toast('Você precisa de 350 moedinhas.',true);return}state.coins-=350;state.plotCount++;state.crops.push(null);save();updateHUD();renderFarm();toast('Um canteiro novinho em folha! 🌿')};
  }
  function neighbors(){openModal(`<h2>🏡 Vizinhança querida</h2><p class="modal-sub">Uma mãozinha entre amigos faz toda diferença. Visite e cuide das hortas do vale!</p><div class="shop-grid"><div class="shop-row"><span>👨🏻‍🌾</span><div><b>Seu Zé</b><small>Tem 2 cenouras prontas para colher!</small></div><button data-visit="Seu Zé">Visitar</button></div><div class="shop-row"><span>👩🏽‍🌾</span><div><b>Lia do Vale</b><small>Moranguinhos quase no ponto 🍓</small></div><button data-visit="Lia do Vale">Visitar</button></div><div class="shop-row"><span>🧑🏻‍🌾</span><div><b>Tonico</b><small>Esqueceu de regar o milho 🌽</small></div><button data-visit="Tonico">Visitar</button></div></div><div class="notice" style="margin-top:12px"><span>💚</span><div><b>Amizade vale ouro</b>Ajude seus vizinhos para ganhar XP e presentinhos!</div></div>`);document.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>{closeModal();toast(`Você visitou ${b.dataset.visit}! Deixou um bilhetinho carinhoso 💌`);state.xp+=5;updateHUD();save()})}
  function foxEvent(){if(state.stolenToday>=1){toast('O Astuto já fez seu passeio hoje. Amanhã tem mais!');return}const ready=state.crops.findIndex(p=>p&&!p.dead&&Date.now()>=p.readyAt);state.stolenToday++;if(ready>=0){const crop=cropById(state.crops[ready].crop);state.crops[ready]=null;state.coins+=Math.round(crop.sell*crop.yield*.6);updateHUD();renderFarm();save();openModal(`<h2>🦊 O Astuto passou por aqui!</h2><div class="event-card"><span>🦊</span><h3>Um visitante ligeiro!</h3><p>Ele levou uma colheita madura, mas deixou umas moedinhas como agradecimento. Coloque um espantalho para proteger seus canteiros!</p></div><button class="modal-action" id="foxOk">Tudo bem, raposinha!</button>`);$('foxOk').onclick=closeModal;}else{openModal(`<h2>🦊 Passeio do Astuto</h2><div class="event-card"><span>🌿</span><h3>Por enquanto, tudo seguro!</h3><p>Não há plantações maduras para o Astuto levar. Mas cuidado: colher no prazo é importante! Depois de 24 horas maduras, elas murcham.</p></div><button class="modal-action" id="foxOk">Vou ficar de olho!</button>`);$('foxOk').onclick=closeModal}}
  function waterAll(){let count=0;state.crops.forEach(p=>{if(p&&!p.dead&&Date.now()<p.readyAt&&!p.watered){p.watered=true;p.readyAt=Math.max(Date.now(),p.readyAt-25000);count++}});if(count){save();renderFarm();toast(`Regou ${count} canteiro(s)! Crescimento acelerado 💧`)}else toast('Todos os canteiros já estão regados ou prontos!')}
  function showJournal(){openModal(`<h2>📖 Diário do campo</h2><p class="modal-sub">Suas lembranças e descobertas na fazenda.</p><div class="notice-list"><div class="notice"><span>🌱</span><div><b>Uma nova estação, novas possibilidades</b>Cada estação dura 7 dias. Plante os cultivos favoritos da natureza!</div></div><div class="notice"><span>⏰</span><div><b>Cuide das plantinhas maduras</b>Depois de 24 horas prontas, elas murcham. Mas nunca é tarde para recomeçar.</div></div><div class="notice"><span>🦊</span><div><b>O Astuto está de olho!</b>Uma vez por dia, ele pode levar uma colheita madura. Colha logo ou visite amigos para se proteger.</div></div><div class="notice"><span>✨</span><div><b>Plantio fora da estação</b>Cultivos fora de época levam 65% mais tempo e rendem menos. Água dá um empurrãozinho!</div></div></div>`)}
  function actionModal(title,emoji,body,button){openModal(`<h2>${emoji} ${title}</h2><div class="event-card"><span>${emoji}</span><p>${body}</p></div><button class="modal-action" id="actionOk">${button}</button>`);$('actionOk').onclick=closeModal}
  function setView(view){selectedView=view;document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view===view));if(view==='market')shop();else if(view==='neighbors')neighbors();else if(view==='journal')showJournal();else toast('Você já está na sua fazendinha! 🌱')}
  function tick(){
    const t=Date.now(); let changed=false;
    state.crops.forEach(p=>{if(p&&!p.dead&&t-p.readyAt>=86400000){p.dead=true;changed=true}});
    if(changed){save();renderFarm();toast('Uma plantinha passou 24h madura e murchou. Limpe o canteiro para plantar de novo.',true)}
    updateHeader();renderFarm();
  }
  $('modalClose').addEventListener('click',closeModal);$('modalBackdrop').addEventListener('click',e=>{if(e.target===$('modalBackdrop'))closeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
  document.querySelectorAll('.nav-item').forEach(n=>n.addEventListener('click',()=>setView(n.dataset.view)));
  document.querySelectorAll('.neighbor-widget .visit-btn,.neighbor-widget [data-view="neighbors"]').forEach(n=>n.addEventListener('click',neighbors));
  $('allSeeds').onclick=()=>showSeedPicker(null); $('waterAll').onclick=waterAll; $('stealBtn').onclick=foxEvent; $('weatherBtn').onclick=()=>actionModal('Previsão do Vale','🌤️','Céu aberto e uma brisa leve! As plantações da estação atual crescem com saúde. Não se esqueça de regar os canteiros para acelerar o crescimento.','Que dia lindo!'); $('weatherDetail').onclick=()=>actionModal('Clima do Vale','🌤️','Sol entre nuvens, 22°C. Chance de chuva à tarde: 15%. As abelhinhas estão trabalhando a todo vapor!','Entendi');
  $('expandBtn').onclick=shop; $('earnBtn').onclick=()=>{state.coins+=100;save();updateHUD();toast('Você vendeu uns produtos do cesto! +100 moedinhas 🪙')}; $('gemBtn').onclick=()=>actionModal('Cristais do campo','💎','Cristais são presentes raros por subir de nível. Continue plantando e colhendo para ganhar mais!','Continuar'); $('missionBtn').onclick=()=>{if(state.mission>=3){state.mission=0;state.coins+=80;save();updateHUD();toast('Missão resgatada! +80 moedinhas 🎁')}else actionModal('Missão do dia','✨',`Você já colheu ${state.mission} de 3 plantações. Colha mais para ganhar 80 moedinhas!`,'Vamos lá!')}; $('seasonInfo').onclick=()=>actionModal('As estações do ano','🌷','Cada estação dura 7 dias reais. Primavera: cenoura e morango. Verão: tomate e milho. Outono: abóbora e girassol. Inverno: rabanete e mirtilo. Fora da estação, o cultivo demora 65% mais e rende menos.','Que legal!'); $('tipClose').onclick=()=>document.querySelector('.tip-strip').remove(); $('menuBtn').onclick=showJournal; $('soundBtn').onclick=()=>toast('A trilha sonora do campo está chegando 🎵');
  document.querySelectorAll('.farm-switch button').forEach((b,i)=>b.addEventListener('click',()=>{if(i===0){document.querySelectorAll('.farm-switch button').forEach(x=>x.classList.remove('selected'));b.classList.add('selected')}else actionModal('Pomar em construção','🌳','Seu pomar está crescendo! Desbloqueie mais níveis para plantar árvores frutíferas.','Mal posso esperar!')}));
  updateHeader();updateHUD();renderFarm();renderSeeds();setInterval(tick,2500);save();
})();
