
"use strict";

/* =====================================================
   CIVILIZATION EVOLUTION V1.0
   2D Pixel Action Roguelite
   ===================================================== */

const canvas = document.getElementById("game");
if (!canvas) throw new Error("Missing canvas #game");

const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const $ = id => document.getElementById(id);

const ui = {
    era: $("era"),
    hp: $("hp"),
    xp: $("xp"),
    kills: $("kills"),
    weapon: $("weapon"),
    overlay: $("overlay"),
    panel: $("panel")
};

const ERAS = [
    {name:"远古石器时代",stages:3,weapons:["石剑","木弓","石矛"],color:"#9b855e"},
    {name:"石器时代",stages:4,weapons:["磨制石剑","强化弓","长矛"],color:"#82945d"},
    {name:"青铜器时代",stages:5,weapons:["青铜剑","复合弓","青铜长矛"],color:"#b88a49"},
    {name:"铁器时代",stages:6,weapons:["铁剑","战弩","铁枪"],color:"#89929c"},
    {name:"中世纪时代",stages:8,weapons:["骑士剑","重型弩","骑枪"],color:"#b1a17e"},
    {name:"火药时代",stages:10,weapons:["火枪","燧发枪","火药长枪"],color:"#986b48"},
    {name:"现代科技时代",stages:12,weapons:["现代步枪","复合弩枪","动力长枪"],color:"#668b9b"},
    {name:"未来科技时代",stages:15,weapons:["等离子剑","电磁弩","量子长枪"],color:"#7b75c9"}
];

const WEAPON_TYPES = ["sword","bow","spear"];

const keys = {};
const mouse = {x:500,y:250,down:false};

let player;
let enemies=[];
let projectiles=[];
let particles=[];
let medkits=[];
let pickups=[];
let effects=[];

let eraIndex=0;
let stage=1;
let xp=0;
let xpNeeded=10;
let totalKills=0;
let stageKills=0;
let totalBossKills=0;
let totalEraEvolutions=0;
let totalLevelUps=0;
let level=1;

let weaponType=0;
let weaponLevel=0;
let weaponName="";
let legendary=null;

let paused=true;
let gameOver=false;
let lastTime=0;
let elapsed=0;
let spawnTimer=0;
let bossSpawned=false;
let bossDefeated=false;
let screenShake=0;
let healFlash=0;
let skillCooldown=0;
let attackCooldown=0;
let attackAnimation=0;
let attackAnimationType="slash";
let bossWarning=0;

let upgrades={
    damage:0,
    attackSpeed:0,
    extraAttack:0,
    health:0,
    defense:0,
    range:0,
    fire:0,
    clone:0,
    experience:0,
    crit:0
};

const BASE_WEAPONS=[
    {damage:24,range:95,speed:0.42},
    {damage:19,range:500,speed:0.55},
    {damage:22,range:135,speed:0.48}
];

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rand=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];

function era(){
    return ERAS[eraIndex];
}

function currentWeapon(){
    return BASE_WEAPONS[weaponType];
}

function currentWeaponDamage(){
    const base=currentWeapon().damage;
    const eraBonus=1+eraIndex*0.19;
    const weaponBonus=1+weaponLevel*0.12;
    const legendaryBonus=legendary?legendary.damageMultiplier:1;
    return base*eraBonus*weaponBonus*
        (1+upgrades.damage*0.12)*legendaryBonus;
}

function currentAttackSpeed(){
    return Math.max(
        0.09,
        currentWeapon().speed/(1+upgrades.attackSpeed*0.15)
    );
}

function currentAttackRange(){
    return currentWeapon().range*
        (1+upgrades.range*0.12)*
        (legendary?legendary.rangeMultiplier:1);
}

function createPlayer(){
    return {
        x:W*0.35,
        y:430,
        vx:0,
        vy:0,
        hp:120,
        maxHp:120,
        face:1,
        onGround:true,
        crouch:false,
        invincible:0,
        animation:0,
        moving:false
    };
}

function showPanel(html){
    ui.panel.innerHTML=html;
    ui.overlay.style.display="flex";
}

function hidePanel(){
    ui.overlay.style.display="none";
}

function updateHUD(){
    if(!player)return;

    ui.era.textContent=
        `${era().name} · 阶段 ${stage}/${era().stages}`;

    ui.hp.textContent=
        `生命 ${Math.ceil(player.hp)}/${player.maxHp}`;

    ui.xp.textContent=
        `等级 ${level} · 经验 ${Math.floor(xp)}/${xpNeeded}`;

    ui.kills.textContent=
        `本阶段击杀 ${stageKills} · 总击杀 ${totalKills}`;

    ui.weapon.textContent=
        `${weaponName}${legendary?" ★传奇":""}`;
}

/* ==================== 初始化 ==================== */

function startGame(type){
    weaponType=type;
    weaponLevel=0;
    legendary=null;
    eraIndex=0;
    stage=1;
    xp=0;
    xpNeeded=10;
    level=1;

    totalKills=0;
    stageKills=0;
    totalBossKills=0;
    totalEraEvolutions=0;

    upgrades={
        damage:0,
        attackSpeed:0,
        extraAttack:0,
        health:0,
        defense:0,
        range:0,
        fire:0,
        clone:0,
        experience:0,
        crit:0
    };

    player=createPlayer();

    if(type===2){
        player.maxHp=135;
        player.hp=135;
    }

    enemies=[];
    projectiles=[];
    particles=[];
    medkits=[];
    pickups=[];
    effects=[];

    bossSpawned=false;
    bossDefeated=false;
    paused=false;
    gameOver=false;
    elapsed=0;
    spawnTimer=1;
    skillCooldown=0;
    attackCooldown=0;

    weaponName=era().weapons[type];

    hidePanel();
    updateHUD();
}

function weaponSelection(){
    showPanel(`
        <h2>文明轮回</h2>
        <h3>选择你的初始武器</h3>
        <div class="choices">
            <button data-w="0">⚔ 石剑<br>近距离高伤害</button>
            <button data-w="1">🏹 木弓<br>远距离安全输出</button>
            <button data-w="2">🛡 石矛与盾<br>攻击距离和生存能力均衡</button>
        </div>
    `);

    ui.panel.querySelectorAll("[data-w]").forEach(b=>{
        b.onclick=()=>startGame(Number(b.dataset.w));
    });
}

function resetAll(){
    player=null;
    weaponSelection();
}

function restartGame(){
    resetAll();
}

/* ==================== 经验和升级 ==================== */

function gainExperience(amount){
    xp+=amount*(1+upgrades.experience*0.12);

    while(xp>=xpNeeded){
        xp-=xpNeeded;
        level++;
        totalLevelUps++;
        xpNeeded=Math.floor(xpNeeded*1.16+2);
        chooseUpgrade();
    }
}

const UPGRADE_LIST=[
    {name:"武力强化",desc:"攻击伤害增加12%",run:()=>upgrades.damage++},
    {name:"攻击速度",desc:"攻击速度增加15%",run:()=>upgrades.attackSpeed++},
    {name:"额外攻击",desc:"攻击次数增加1次",run:()=>upgrades.extraAttack++},
    {name:"坚韧体魄",desc:"最大生命增加20并恢复20点",run:()=>{
        player.maxHp+=20;
        player.hp=Math.min(player.maxHp,player.hp+20);
        upgrades.health++;
    }},
    {name:"防御强化",desc:"受到的伤害减少",run:()=>upgrades.defense++},
    {name:"武器强化",desc:"攻击范围增加12%",run:()=>upgrades.range++},
    {name:"火焰附魔",desc:"攻击附加持续火焰伤害",run:()=>upgrades.fire++},
    {name:"幻影攻击",desc:"增加额外分身攻击",run:()=>upgrades.clone++},
    {name:"经验增幅",desc:"获得经验增加12%",run:()=>upgrades.experience++},
    {name:"致命一击",desc:"暴击概率增加8%",run:()=>upgrades.crit++}
];

function chooseUpgrade(){
    paused=true;

    const options=[...UPGRADE_LIST]
        .sort(()=>Math.random()-.5).slice(0,3);

    showPanel(`
        <h2>等级提升！</h2>
        <p>当前等级：${level}</p>
        <div class="choices">
        ${options.map((o,i)=>`
            <button data-u="${i}">
                <strong>${o.name}</strong><br><br>${o.desc}
            </button>
        `).join("")}
        </div>
    `);

    ui.panel.querySelectorAll("[data-u]").forEach(b=>{
        b.onclick=()=>{
            options[Number(b.dataset.u)].run();
            paused=false;
            hidePanel();
            updateHUD();
        };
    });
}

/* ==================== 阶段系统 ==================== */

function stageKillsRequired(){
    return 8+stage*3+eraIndex*2;
}

function isBossStage(){
    const last=stage===era().stages;
    const laterStage=stage>=6;
    return last||laterStage;
}

function stageComplete(){
    return stageKills>=stageKillsRequired()&&
        bossDefeated;
}

function nextStage(){
    paused=true;

    if(stage>=era().stages){
        evolveEra();
        return;
    }

    stage++;
    stageKills=0;
    bossSpawned=false;
    bossDefeated=false;
    enemies=[];
    projectiles=[];
    spawnTimer=1;

    weaponLevel++;
    weaponName=era().weapons[weaponType];

    showPanel(`
        <h2>阶段完成</h2>
        <h3>${era().name}</h3>
        <p>武器熟练度提升：${weaponName}</p>
        <p>选择继续你的文明进化。</p>
        <button id="next">进入下一阶段</button>
    `);

    $("next").onclick=()=>{
        paused=false;
        hidePanel();
    };
}

function evolveEra(){
    if(eraIndex>=ERAS.length-1){
        finalEvolution();
        return;
    }

    eraIndex++;
    totalEraEvolutions++;
    stage=1;
    stageKills=0;
    bossSpawned=false;
    bossDefeated=false;

    enemies=[];
    projectiles=[];
    weaponLevel=0;
    weaponName=era().weapons[weaponType];

    player.maxHp+=15;
    player.hp=Math.min(player.maxHp,player.hp+35);

    showPanel(`
        <h2>文明进化成功！</h2>
        <h3>${era().name}</h3>
        <p>你的武器已经进化为：${weaponName}</p>
        <p>生命上限增加，恢复35点生命。</p>
        <button id="evolveContinue">进入新时代</button>
    `);

    $("evolveContinue").onclick=()=>{
        paused=false;
        hidePanel();
    };
}

function finalEvolution(){
    paused=true;

    showPanel(`
        <h2>人类文明达到科技巅峰！</h2>
        <h3>全球科技大爆炸</h3>
        <p>科技失控，全球核战争爆发。</p>
        <div id="nuclearScene" class="nuclear-scene">
            ☢
        </div>
        <p>文明终结，新的轮回即将开始。</p>
        <button id="restartCycle">开启新的文明轮回</button>
    `);

    $("restartCycle").onclick=()=>{
        const oldKills=totalKills;
        const oldEras=totalEraEvolutions;
        resetAll();
        totalKills=oldKills;
        totalEraEvolutions=oldEras;
    };
}

/* ==================== 敌人系统 ==================== */

function enemyStats(){
    return {
        hp:30*Math.pow(1.16,eraIndex)*Math.pow(1.10,stage-1),
        damage:7+eraIndex*1.5+stage*.55,
        defense:Math.min(0.45,eraIndex*.035+stage*.012),
        speed:42+eraIndex*4+stage*1.5
    };
}

function spawnEnemy(){
    const s=enemyStats();
    const side=Math.random()<.5?-1:1;

    const brute=Math.random()<.2;

    enemies.push({
        x:side<0?W+30:-30,
        y:430,
        hp:s.hp*(brute?1.4:1),
        maxHp:s.hp*(brute?1.4:1),
        damage:s.damage*(brute?1.35:1),
        defense:s.defense,
        speed:s.speed*(brute?.75:1),
        kind:brute?"brute":"normal",
        boss:false,
        burn:0,
        attackTimer:0
    });
}

function spawnBoss(finalBoss=false){
    if(bossSpawned)return;

    bossSpawned=true;

    const multiplier=finalBoss?8:4;

    const s=enemyStats();

    enemies.push({
        x:W+70,
        y:430,
        hp:s.hp*multiplier,
        maxHp:s.hp*multiplier,
        damage:s.damage*(finalBoss?3.5:2.5),
        defense:Math.min(.72,s.defense+.35),
        speed:finalBoss?25:32,
        kind:"boss",
        boss:true,
        finalBoss,
        burn:0,
        attackTimer:2.5,
        warning:0,
        projectileTimer:2.5,
        name:finalBoss?"时代终极统治者":"远古巨兽"
    });
}

/* ==================== Boss 远程攻击 ==================== */

function bossAttack(enemy){
    if(enemy.warning>0)return;

    enemy.warning=.8;
    bossWarning=.8;

    effects.push({
        type:"warning",
        x:player.x,
        y:player.y,
        life:.8
    });
}

function fireBossProjectile(enemy){
    const dx=player.x-enemy.x;
    const dy=(player.y-28)-(enemy.y-35);
    const length=Math.hypot(dx,dy)||1;

    projectiles.push({
        x:enemy.x,
        y:enemy.y-35,
        vx:dx/length*230,
        vy:dy/length*230,
        damage:enemy.damage,
        life:4,
        hostile:true,
        radius:10
    });
}

function updateBoss(enemy,dt){
    if(enemy.x>W-180){
        enemy.x-=enemy.speed*dt;
        return;
    }

    enemy.projectileTimer-=dt;

    if(enemy.projectileTimer<=0&&enemy.warning<=0){
        bossAttack(enemy);
        enemy.projectileTimer=enemy.finalBoss?1.8:2.8;
    }

    if(enemy.warning>0){
        enemy.warning-=dt;

        if(enemy.warning<=0){
            fireBossProjectile(enemy);
        }
    }

    // Boss 缓慢接近玩家，但保持远程攻击距离。
    if(Math.abs(enemy.x-player.x)>145){
        enemy.x+=Math.sign(player.x-enemy.x)*enemy.speed*.25*dt;
    }
}

/* ==================== 攻击系统 ==================== */

function addProjectile(x,y,vx,vy,damage,hostile=false){
    projectiles.push({
        x,y,vx,vy,damage,
        hostile,
        life:3,
        radius:hostile?10:5
    });
}

function damageEnemy(enemy,damage){
    const actual=damage*(1-enemy.defense);

    enemy.hp-=actual;

    if(upgrades.fire>0){
        enemy.burn=Math.max(enemy.burn,2);
    }

    burst(enemy.x,enemy.y-30,"#f4cf83",5);
}

function attackEnemy(){
    const damage=currentWeaponDamage();
    const range=currentAttackRange();

    const hits=1+upgrades.extraAttack+
        (legendary?legendary.extraAttacks:0);

    const crit=Math.random()<Math.min(.8,upgrades.crit*.08);
    const finalDamage=damage*(crit?2:1);

    if(weaponType===1){
        for(let n=0;n<hits;n++){
            addProjectile(
                player.x+player.face*20,
                player.y-30,
                player.face*620,
                n*8,
                finalDamage
            );
        }

        attackAnimationType="bow";
    }else{
        attackAnimationType="slash";

        for(const enemy of enemies){
            const dx=enemy.x-player.x;

            if(Math.abs(dx)<range&&dx*player.face>-18){
                damageEnemy(enemy,finalDamage);

                for(let n=1;n<hits;n++){
                    damageEnemy(enemy,finalDamage*.45);
                }
            }
        }
    }

    if(upgrades.clone>0&&Math.random()<.2){
        for(const enemy of enemies){
            if(Math.abs(enemy.x-player.x)<range*1.5){
                damageEnemy(enemy,damage*.5);
            }
        }
    }

    attackAnimation=.3;
}

function useSkill(){
    if(skillCooldown>0)return;

    skillCooldown=5;

    const damage=currentWeaponDamage()*2.5;

    if(weaponType===1){
        for(let i=-2;i<=2;i++){
            addProjectile(
                player.x+player.face*20,
                player.y-30,
                player.face*550,
                i*75,
                damage
            );
        }
    }else{
        for(const enemy of enemies){
            if(Math.abs(enemy.x-player.x)<currentAttackRange()*2){
                damageEnemy(enemy,damage);
            }
        }
    }

    screenShake=.25;
    burst(player.x,player.y-30,"#ffe08b",20);
}

/* ==================== 击杀与传奇武器 ==================== */

function createLegendary(){
    const names=[
        "远古王者之刃",
        "天空猎神之弓",
        "泰坦战争长枪",
        "不朽者武器"
    ];

    const legendaryData={
        name:pick(names),
        damageMultiplier:1.85+eraIndex*.1,
        rangeMultiplier:1.45,
        extraAttacks:2,
        color:"#ffd45a"
    };

    return legendaryData;
}

function bossDeath(enemy){
    totalBossKills++;

    if(Math.random()<(enemy.finalBoss?.65:.35)){
        pickups.push({
            x:enemy.x,
            y:enemy.y-40,
            type:"legendary",
            item:createLegendary(),
            life:25,
            bob:0
        });
    }

    burst(enemy.x,enemy.y-30,"#ffce65",35);

    if(enemy.finalBoss){
        bossDefeated=true;
        nextStage();
    }else{
        bossDefeated=true;
        if(stageComplete())nextStage();
    }
}

function enemyDeath(enemy){
    totalKills++;
    stageKills++;

    gainExperience(enemy.boss?12:2);

    if(!enemy.boss&&Math.random()<.20){
        medkits.push({
            x:enemy.x,
            y:enemy.y-15,
            life:15,
            bob:0
        });
    }

    if(enemy.boss){
        bossDeath(enemy);
    }
}

/* ==================== 更新逻辑 ==================== */

function updatePlayer(dt){
    const left=keys.ArrowLeft||keys.a||keys.A;
    const right=keys.ArrowRight||keys.d||keys.D;

    player.crouch=!!(keys.ArrowDown||keys.s||keys.S);
    player.vx=(Number(right)-Number(left))*240;

    if(left)player.face=-1;
    if(right)player.face=1;

    player.x=clamp(player.x+player.vx*dt,20,W-20);

    if((keys.ArrowUp||keys.w||keys.W||keys[" "])&&player.onGround){
        player.vy=-490;
        player.onGround=false;
        keys.ArrowUp=false;
        keys.w=false;
        keys.W=false;
        keys[" "]=false;
    }

    player.vy+=1050*dt;
    player.y+=player.vy*dt;

    if(player.y>=430){
        player.y=430;
        player.vy=0;
        player.onGround=true;
    }

    player.invincible=Math.max(0,player.invincible-dt);
    player.animation=Math.max(0,player.animation-dt);
    attackAnimation=Math.max(0,attackAnimation-dt);

    attackCooldown=Math.max(0,attackCooldown-dt);
    skillCooldown=Math.max(0,skillCooldown-dt);
    healFlash=Math.max(0,healFlash-dt);
}

function updateEnemies(dt){
    for(const enemy of enemies){
        if(enemy.boss){
            updateBoss(enemy,dt);
            continue;
        }

        const dx=player.x-enemy.x;
        enemy.x+=Math.sign(dx)*enemy.speed*dt;

        if(enemy.burn>0){
            enemy.burn-=dt;
            enemy.hp-=6*dt;
        }

        if(Math.abs(dx)<29&&player.invincible<=0){
            player.hp-=Math.max(
                1,
                enemy.damage-upgrades.defense*1.5
            );

            player.invincible=.7;
            screenShake=.12;
        }
    }
}

function updateProjectiles(dt){
    for(const p of projectiles){
        p.x+=p.vx*dt;
        p.y+=p.vy*dt;
        p.life-=dt;

        if(p.hostile){
            const distance=Math.hypot(
                p.x-player.x,
                p.y-(player.y-25)
            );

            if(distance<p.radius+17&&player.invincible<=0){
                player.hp-=Math.max(
                    1,
                    p.damage-upgrades.defense*1.5
                );

                player.invincible=.8;
                p.life=0;
                burst(player.x,player.y-25,"#ff654f",10);
            }
        }else{
            for(const enemy of enemies){
                if(Math.hypot(p.x-enemy.x,p.y-(enemy.y-28))<24){
                    damageEnemy(enemy,p.damage);
                    p.life=0;
                    break;
                }
            }
        }
    }

    projectiles=projectiles.filter(p=>p.life>0);
}

function updatePickups(dt){
    for(const m of medkits){
        m.life-=dt;
        m.bob+=dt*5;

        if(Math.hypot(m.x-player.x,m.y-(player.y-25))<36){
            player.hp=player.maxHp;
            m.life=0;
            healFlash=.8;
            burst(player.x,player.y-25,"#7aff9a",15);
        }
    }

    medkits=medkits.filter(m=>m.life>0);

    for(const item of pickups){
        item.life-=dt;
        item.bob+=dt*3;

        // 传奇装备自动拾取
        if(Math.hypot(item.x-player.x,item.y-(player.y-30))<90){
            legendary=item.item;
            weaponName=legendary.name;
            item.life=0;

            showPanel(`
                <h2 style="color:#ffd45a">★ 传奇武器获得！</h2>
                <h3>${legendary.name}</h3>
                <p>攻击倍率：${legendary.damageMultiplier.toFixed(2)}倍</p>
                <p>攻击范围：增加45%</p>
                <p>额外攻击次数：+2</p>
                <button id="collectLegendary">继续战斗</button>
            `);

            paused=true;
            $("collectLegendary").onclick=()=>{
                paused=false;
                hidePanel();
            };
        }
    }

    pickups=pickups.filter(p=>p.life>0);
}

function updateDeaths(){
    for(let i=enemies.length-1;i>=0;i--){
        const enemy=enemies[i];

        if(enemy.hp<=0){
            enemies.splice(i,1);
            enemyDeath(enemy);
        }
    }
}

function update(dt){
    if(paused||!player||gameOver)return;

    elapsed+=dt;

    updatePlayer(dt);

    if(mouse.down&&attackCooldown<=0){
        attackEnemy();
        attackCooldown=currentAttackSpeed();
    }

    if(elapsed>=spawnTimer&&!bossSpawned){
        const bossStage=isBossStage();

        if(bossStage&&stageKills>=stageKillsRequired()-2){
            spawnBoss(stage===era().stages);
        }else if(enemies.filter(e=>!e.boss).length<Math.min(
            9,2+Math.floor((upgrades.damage+upgrades.health)/2)
                +Math.floor(stage/3)
        )){
            spawnEnemy();
        }

        spawnTimer=elapsed+Math.max(
            .8,
            3-eraIndex*.18-stage*.06
        );
    }

    updateEnemies(dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateDeaths();

    if(!isBossStage()&&stageKills>=stageKillsRequired()){
        nextStage();
    }

    if(isBossStage()&&bossDefeated&&
        stageKills>=stageKillsRequired()){
        nextStage();
    }

    if(player.hp<=0){
        player.hp=0;
        gameOver=true;
        paused=true;

        showPanel(`
            <h2>文明暂时终结</h2>
            <p>累计击杀：${totalKills}</p>
            <p>累计时代进化：${totalEraEvolutions}</p>
            <p>到达：${era().name} 第${stage}阶段</p>
            <button id="again">重新开始</button>
        `);

        $("again").onclick=()=>{
            gameOver=false;
            resetAll();
        };
    }

    screenShake=Math.max(0,screenShake-dt);
    updateHUD();
}

/* ==================== 绘制背景 ==================== */

function drawBackground(){
    const bg=ctx.createLinearGradient(0,0,0,H);

    bg.addColorStop(0,"#233d4b");
    bg.addColorStop(.65,era().color);
    bg.addColorStop(1,"#3b4332");

    ctx.fillStyle=bg;
    ctx.fillRect(0,0,W,H);

    // 太阳
    ctx.fillStyle="#e9ca85";
    ctx.fillRect(W-180,65,50,50);

    // 山脉
    for(let i=0;i<9;i++){
        const x=i*130;

        ctx.fillStyle=i%2?"#4c6855":"#40564a";
        ctx.beginPath();
        ctx.moveTo(x,400);
        ctx.lineTo(x+65,215+(i%3)*25);
        ctx.lineTo(x+145,400);
        ctx.fill();
    }

    // 云朵
    for(let i=0;i<5;i++){
        const x=(i*215+70)%W;
        const y=90+(i%3)*35;

        ctx.fillStyle="#b8c4b2";
        ctx.fillRect(x,y,50,9);
        ctx.fillRect(x+12,y-8,23,13);
        ctx.fillRect(x+32,y-3,23,10);
    }

    // 树木
    for(let i=0;i<10;i++){
        const x=i*115+30;

        ctx.fillStyle="#60452d";
        ctx.fillRect(x-5,345,10,85);

        ctx.fillStyle="#355d3c";
        ctx.fillRect(x-24,290,48,58);

        ctx.fillStyle="#547a49";
        ctx.fillRect(x-17,272,34,30);
    }

    // 地面
    ctx.fillStyle="#59442e";
    ctx.fillRect(0,431,W,109);

    ctx.fillStyle="#8c9b5b";
    ctx.fillRect(0,431,W,8);

    for(let i=0;i<55;i++){
        const x=i*19;

        ctx.fillStyle=i%2?"#745b3d":"#806448";
        ctx.fillRect(x,450+(i%4)*17,13,4);

        if(i%3===0){
            ctx.fillStyle="#71904e";
            ctx.fillRect(x+3,420,3,11);
            ctx.fillRect(x+8,416,3,12);
        }
    }

    // 灌木和石块
    for(let i=0;i<12;i++){
        const x=(i*90+30)%W;

        ctx.fillStyle="#6f765f";
        ctx.fillRect(x,416,22,15);

        ctx.fillStyle="#9ca080";
        ctx.fillRect(x+4,412,12,6);

        ctx.fillStyle="#466c42";
        ctx.fillRect(x-10,420,10,10);
    }

    // 小屋
    drawHut(95,431);
    drawHut(W-190,431);

    // 篝火
    ctx.fillStyle="#76502e";
    ctx.fillRect(W*.52,423,25,5);

    ctx.fillStyle="#eb8d39";
    ctx.fillRect(W*.52+7,410,12,14);

    ctx.fillStyle="#ffe18a";
    ctx.fillRect(W*.52+11,403,5,10);
}

function drawHut(x,base){
    ctx.fillStyle="#92704a";
    ctx.fillRect(x,base-43,72,43);

    ctx.fillStyle="#5b402b";
    ctx.beginPath();
    ctx.moveTo(x-10,base-44);
    ctx.lineTo(x+36,base-82);
    ctx.lineTo(x+82,base-44);
    ctx.fill();

    ctx.fillStyle="#38291f";
    ctx.fillRect(x+28,base-28,16,28);
}

/* ==================== 绘制人物 ==================== */

function drawPlayer(){
    const p=player;

    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.scale(p.face,1);

    if(p.invincible>0&&Math.floor(performance.now()/80)%2===0){
        ctx.globalAlpha=.45;
    }

    // 腿
    ctx.fillStyle="#38291f";
    ctx.fillRect(-10,-13,7,13);
    ctx.fillRect(3,-13,7,13);

    // 身体
    ctx.fillStyle="#997449";
    ctx.fillRect(-10,-36,20,p.crouch?22:27);

    // 头
    ctx.fillStyle="#d4a177";
    ctx.fillRect(-8,-51,16,15);

    ctx.fillStyle="#493326";
    ctx.fillRect(-11,-55,22,6);

    ctx.fillStyle="#241b16";
    ctx.fillRect(2,-46,3,3);

    // 攻击动作
    if(attackAnimation>0&&attackAnimationType==="slash"){
        ctx.strokeStyle="#fff0ad";
        ctx.lineWidth=5;

        ctx.beginPath();
        ctx.arc(8,-32,42,-1.3,.8);
        ctx.stroke();

        ctx.strokeStyle=legendary?"#ffe26d":"#e1ded0";
        ctx.lineWidth=6;

        ctx.beginPath();
        ctx.moveTo(8,-30);
        ctx.lineTo(42,-48);
        ctx.stroke();
    }

    if(attackAnimation>0&&attackAnimationType==="bow"){
        ctx.strokeStyle="#e4d3a6";
        ctx.lineWidth=3;

        ctx.beginPath();
        ctx.arc(22,-32,20,-1.2,1.2);
        ctx.stroke();
    }

    if(legendary){
        ctx.shadowBlur=15;
        ctx.shadowColor="#ffd45a";
    }

    ctx.restore();
    ctx.globalAlpha=1;
    ctx.shadowBlur=0;

    if(healFlash>0){
        ctx.strokeStyle="#76ff9b";
        ctx.lineWidth=4;
        ctx.globalAlpha=healFlash;
        ctx.beginPath();
        ctx.arc(p.x,p.y-25,40,0,Math.PI*2);
        ctx.stroke();
        ctx.globalAlpha=1;
    }
}

function drawEnemies(){
    for(const e of enemies){
        if(e.boss){
            ctx.fillStyle=e.finalBoss?"#5d276c":"#714b39";
            ctx.fillRect(e.x-35,e.y-85,70,82);

            ctx.fillStyle="#e6c16d";
            ctx.fillRect(e.x-22,e.y-70,10,10);
            ctx.fillRect(e.x+12,e.y-70,10,10);

            // Boss 血条
            ctx.fillStyle="#241b27";
            ctx.fillRect(W/2-190,20,380,14);

            ctx.fillStyle=e.finalBoss?"#b83fcb":"#dc594c";
            ctx.fillRect(
                W/2-190,
                20,
                380*Math.max(0,e.hp/e.maxHp),
                14
            );

            ctx.fillStyle="white";
            ctx.font="14px sans-serif";
            ctx.textAlign="center";
            ctx.fillText(e.name,W/2,16);
            ctx.textAlign="left";
        }else{
            ctx.fillStyle=e.kind==="brute"?"#806044":"#718c45";
            ctx.fillRect(e.x-13,e.y-38,26,30);

            ctx.fillStyle="#d4b27c";
            ctx.fillRect(e.x-8,e.y-46,16,12);

            ctx.fillStyle="#f6d16c";
            ctx.fillRect(e.x+3,e.y-42,4,4);

            ctx.fillStyle="#e35a4b";
            ctx.fillRect(
                e.x-15,
                e.y-52,
                30*Math.max(0,e.hp/e.maxHp),
                4
            );
        }
    }
}

function drawObjects(){
    for(const p of projectiles){
        ctx.fillStyle=p.hostile?"#f05d52":"#f0d59a";

        ctx.save();
        ctx.translate(p.x,p.y);
        ctx.rotate(Math.atan2(p.vy,p.vx));
        ctx.fillRect(-8,-3,18,5);
        ctx.restore();
    }

    for(const m of medkits){
        const y=m.y+Math.sin(m.bob)*3;

        ctx.fillStyle="#f8f1dc";
        ctx.fillRect(m.x-11,y-10,22,20);

        ctx.fillStyle="#e44848";
        ctx.fillRect(m.x-3,y-8,6,16);
        ctx.fillRect(m.x-8,y-3,16,6);
    }

    for(const item of pickups){
        const y=item.y+Math.sin(item.bob)*6;

        ctx.shadowBlur=20;
        ctx.shadowColor="#ffd45a";
        ctx.fillStyle="#ffd45a";
        ctx.fillRect(item.x-13,y-13,26,26);
        ctx.shadowBlur=0;

        ctx.fillStyle="#fff3bd";
        ctx.font="18px sans-serif";
        ctx.fillText("★",item.x-9,y+6);
    }

    for(const e of effects){
        ctx.globalAlpha=Math.max(0,e.life);
        ctx.strokeStyle="#ff6259";
        ctx.lineWidth=4;
        ctx.strokeRect(e.x-45,e.y-55,90,75);
        ctx.globalAlpha=1;
    }
}

function drawParticles(){
    for(const p of particles){
        ctx.globalAlpha=clamp(p.life,0,1);
        ctx.fillStyle=p.color;
        ctx.fillRect(p.x,p.y,4,4);
    }

    ctx.globalAlpha=1;
}

function drawHUD(){
    ctx.fillStyle="#252d2d";
    ctx.fillRect(18,18,220,9);

    ctx.fillStyle="#dc584d";
    ctx.fillRect(
        18,18,
        220*clamp(player.hp/player.maxHp,0,1),
        9
    );

    ctx.fillStyle="#e5c45d";
    ctx.fillRect(
        18,33,
        220*clamp(xp/xpNeeded,0,1),
        5
    );
}

function render(){
    ctx.save();

    if(screenShake>0){
        ctx.translate(rand(-3,3),rand(-3,3));
    }

    drawBackground();

    if(player){
        drawEnemies();
        drawPlayer();
        drawObjects();
        drawParticles();
        drawHUD();
    }

    ctx.restore();

    if(player)updateHUD();
}

/* ==================== 操作控制 ==================== */

window.addEventListener("keydown",e=>{
    keys[e.key]=true;

    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)){
        e.preventDefault();
    }
});

window.addEventListener("keyup",e=>{
    keys[e.key]=false;
});

canvas.addEventListener("mousemove",e=>{
    const r=canvas.getBoundingClientRect();

    mouse.x=(e.clientX-r.left)*W/r.width;
    mouse.y=(e.clientY-r.top)*H/r.height;

    if(player&&!paused){
        player.face=mouse.x>=player.x?1:-1;
    }
});

canvas.addEventListener("mousedown",e=>{
    if(e.button===0){
        mouse.down=true;
    }

    if(e.button===2){
        useSkill();
    }
});

window.addEventListener("mouseup",()=>{
    mouse.down=false;
});

canvas.addEventListener("contextmenu",e=>e.preventDefault());

/* ==================== 主循环 ==================== */

function gameLoop(time){
    const dt=Math.min(
        .033,
        Math.max(0,(time-lastTime)/1000)
    );

    lastTime=time;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
}

resetAll();
requestAnimationFrame(gameLoop);
