
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

let keys = {};
let mouse = {x: 600, y: 300, down: false};

const weapons = [
    {name:"长剑", damage:20, range:85, speed:350, skill:"旋风斩"},
    {name:"弓箭", damage:14, range:400, speed:450, skill:"三连箭"},
    {name:"长枪配盾", damage:17, range:125, speed:420, skill:"盾击"}
];

let player, enemies, bullets, particles;
let weapon = 0;
let stage = 1;
let kills = 0;
let totalKills = 0;
let xp = 0;
let maxXp = 10;
let paused = true;
let selected = false;
let attackTime = 0;
let skillTime = 0;
let spawnTime = 0;
let lastTime = 0;
let upgrades = {
    damage:0,
    defense:0,
    health:0,
    speed:0,
    fire:0,
    echo:0,
    experience:0
};

function newPlayer() {
    return {
        x:180,
        y:430,
        vx:0,
        vy:0,
        hp:100,
        maxHp:100,
        face:1,
        ground:true,
        invincible:0,
        crouch:false
    };
}

function restartGame() {
    player = newPlayer();
    enemies = [];
    bullets = [];
    particles = [];
    weapon = 0;
    stage = 1;
    kills = 0;
    totalKills = 0;
    xp = 0;
    maxXp = 10;
    attackTime = 0;
    skillTime = 0;
    spawnTime = 0;
    upgrades = {
        damage:0,
        defense:0,
        health:0,
        speed:0,
        fire:0,
        echo:0,
        experience:0
    };

    paused = true;
    selected = false;
    showWeaponSelection();
}

function showOverlay(html) {
    document.getElementById("panel").innerHTML = html;
    document.getElementById("overlay").style.display = "flex";
}

function hideOverlay() {
    document.getElementById("overlay").style.display = "none";
}

function showWeaponSelection() {
    showOverlay(`
        <h2>选择你的初始武器</h2>
        <p>选择一种武器，开始文明进化之旅。</p>
        <div class="choices">
            <button onclick="selectWeapon(0)">
                ⚔ 长剑<br><br>均衡近战
            </button>
            <button onclick="selectWeapon(1)">
                🏹 弓箭<br><br>远程攻击
            </button>
            <button onclick="selectWeapon(2)">
                🛡 长枪配盾<br><br>高防御
            </button>
        </div>
    `);
}

function selectWeapon(id) {
    weapon = id;
    player = newPlayer();

    if (id === 2) {
        player.maxHp = 120;
        player.hp = 120;
    }

    selected = true;
    paused = false;
    hideOverlay();
}

function spawnEnemy() {
    let side = Math.random() < 0.5 ? -1 : 1;
    let hp = 35 * Math.pow(1.035, stage-1);

    enemies.push({
        x:side < 0 ? W+30 : -30,
        y:430,
        hp:hp,
        maxHp:hp,
        speed:45 + stage*1.5 + Math.random()*15,
        damage:8 + stage*0.45,
        hit:0,
        burn:0
    });
}

function particle(x,y,color) {
    for(let i=0;i<7;i++) {
        particles.push({
            x:x,
            y:y,
            vx:(Math.random()-0.5)*180,
            vy:(Math.random()-0.5)*180,
            life:0.5,
            color:color
        });
    }
}

function attack(skill=false) {
    if(!selected || paused) return;

    let now = performance.now();

    if(skill) {
        if(now-skillTime < 5000) return;
        skillTime = now;

        if(weapon === 1) {
            for(let i=-1;i<=1;i++) {
                bullets.push({
                    x:player.x,
                    y:player.y-30,
                    vx:player.face*500,
                    vy:i*65,
                    damage:weapons[weapon].damage*2,
                    life:1
                });
            }
        } else {
            enemies.forEach(e=>{
                let d = Math.abs(e.x-player.x);
                if(d < 150) {
                    e.hp -= weapons[weapon].damage*2.5;
                    e.hit = 0.2;
                    particle(e.x,e.y-20,"#ffbd59");
                }
            });

            if(weapon === 2) {
                enemies.forEach(e=>{
                    if(Math.abs(e.x-player.x)<160) {
                        e.x += player.face*65;
                    }
                });
            }
        }

        particle(player.x,player.y-20,"#ffd166");
        return;
    }

    if(now-attackTime < weapons[weapon].speed /
        (1+upgrades.speed*0.1)) return;

    attackTime = now;

    if(weapon === 1) {
        bullets.push({
            x:player.x+player.face*20,
            y:player.y-30,
            vx:player.face*600,
            vy:0,
            damage:weapons[weapon].damage,
            life:1
        });
    } else {
        enemies.forEach(e=>{
            let distance = Math.abs(e.x-player.x);

            if(distance < weapons[weapon].range &&
               (e.x-player.x)*player.face > -15) {

                e.hp -= weapons[weapon].damage *
                    (1+upgrades.damage*0.12);

                e.hit = 0.2;

                if(upgrades.fire > 0) {
                    e.burn = 2;
                }

                particle(e.x,e.y-20,"#e6b66c");
            }
        });
    }

    if(upgrades.echo > 0 && Math.random()<0.15) {
        enemies.forEach(e=>{
            if(Math.abs(e.x-player.x)<weapons[weapon].range) {
                e.hp -= weapons[weapon].damage*0.5;
                particle(e.x,e.y-20,"#a8d8ff");
            }
        });
    }
}

function update(dt) {
    if(paused || !selected) return;

    let left = keys.ArrowLeft || keys.a;
    let right = keys.ArrowRight || keys.d;
    let down = keys.ArrowDown || keys.s;

    player.crouch = down;

    player.vx = (right-left)*230;

    if(left) player.face = -1;
    if(right) player.face = 1;

    player.x += player.vx*dt;
    player.x = Math.max(20,Math.min(W-20,player.x));

    if((keys.ArrowUp || keys.w || keys[" "]) && player.ground) {
        player.vy = -480;
        player.ground = false;
        keys.ArrowUp = false;
        keys.w = false;
        keys[" "] = false;
    }

    player.vy += 1000*dt;
    player.y += player.vy*dt;

    if(player.y >= 430) {
        player.y = 430;
        player.vy = 0;
        player.ground = true;
    }

    player.invincible = Math.max(0,player.invincible-dt);

    if(mouse.down) attack();

    if(performance.now()-spawnTime > Math.max(550,1500-stage*25)) {
        spawnEnemy();
        spawnTime = performance.now();
    }

    enemies.forEach(e=>{
        let dx = player.x-e.x;

        e.x += Math.sign(dx)*e.speed*dt;

        if(e.burn > 0) {
            e.burn -= dt;
            e.hp -= 4*dt;
        }

        if(Math.abs(dx)<30 &&
           player.invincible<=0 &&
           Math.abs(player.y-e.y)<55) {

            player.hp -= Math.max(1,
                e.damage-upgrades.defense*1.5);

            player.invincible = 0.7;
            particle(player.x,player.y-20,"#ff6259");
        }
    });

    bullets.forEach(b=>{
        b.x += b.vx*dt;
        b.y += b.vy*dt;
        b.life -= dt;

        enemies.forEach(e=>{
            if(Math.abs(e.x-b.x)<18 &&
               Math.abs(e.y-30-b.y)<25 &&
               b.life>0) {

                e.hp -= b.damage;
                b.life = 0;
                particle(e.x,e.y-20,"#eac77c");
            }
        });
    });

    bullets = bullets.filter(b=>b.life>0);

    particles.forEach(p=>{
        p.x += p.vx*dt;
        p.y += p.vy*dt;
        p.life -= dt;
    });

    particles = particles.filter(p=>p.life>0);

    for(let i=enemies.length-1;i>=0;i--) {
        if(enemies[i].hp<=0) {
            particle(enemies[i].x,enemies[i].y,"#a8b66a");
            enemies.splice(i,1);

            kills++;
            totalKills++;

            xp += 1*(1+upgrades.experience*0.12);

            if(kills >= 8+(stage-1)*2) {
                finishStage();
                break;
            }

            if(xp >= maxXp) {
                xp -= maxXp;
            }
        }
    }

    if(player.hp <= 0) {
        player.hp = 0;
        paused = true;

        showOverlay(`
            <h2>你倒下了！</h2>
            <p>累计击杀：${totalKills}</p>
            <p>到达阶段：${stage}</p>
            <button onclick="restartGame()">重新开始</button>
        `);
    }
}

function finishStage() {
    paused = true;
    kills = 0;
    stage++;
    maxXp += 2;

    if(stage > 5) {
        stage = 5;

        showOverlay(`
            <h2>石器时代完成！</h2>
            <p>你已经征服了远古石器时代。</p>
            <p>累计击杀：${totalKills}</p>
            <button onclick="continueGame()">继续挑战</button>
        `);

        return;
    }

    showUpgrade();
}

function continueGame() {
    paused = false;
    hideOverlay();
}

function showUpgrade() {
    let options = [
        {
            name:"⚔ 武力强化",
            desc:"攻击力增加12%",
            action:()=>upgrades.damage++
        },
        {
            name:"🛡 坚韧体魄",
            desc:"最大生命增加15，并恢复生命",
            action:()=>{
                player.maxHp += 15;
                player.hp = Math.min(player.maxHp,player.hp+15);
                upgrades.health++;
                upgrades.defense++;
            }
        },
        {
            name:"📘 狩猎本能",
            desc:"经验获取增加12%",
            action:()=>upgrades.experience++
        },
        {
            name:"🔥 火焰附魔",
            desc:"攻击附加持续火焰伤害",
            action:()=>upgrades.fire++
        },
        {
            name:"👥 幻影攻击",
            desc:"有15%概率触发额外攻击",
            action:()=>upgrades.echo++
        },
        {
            name:"⚡ 攻击速度",
            desc:"攻击速度增加10%",
            action:()=>upgrades.speed++
        }
    ];

    let choices = options.sort(()=>Math.random()-0.5).slice(0,3);

    showOverlay(`
        <h2>阶段 ${stage-1} 完成！</h2>
        <p>选择一项成长奖励</p>
        <div class="choices">
            ${choices.map((o,i)=>`
                <button onclick="chooseUpgrade(${i})">
                    ${o.name}<br><br>${o.desc}
                </button>
            `).join("")}
        </div>
    `);

    window.currentChoices = choices;
}

function chooseUpgrade(index) {
    window.currentChoices[index].action();
    paused = false;
    hideOverlay();
}

function drawBackground() {
    let gradient = ctx.createLinearGradient(0,0,0,H);
    gradient.addColorStop(0,"#243b46");
    gradient.addColorStop(0.7,"#61705a");
    gradient.addColorStop(1,"#26372e");

    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,W,H);

    ctx.fillStyle = "#40564b";

    for(let i=0;i<8;i++) {
        let x=i*145;
        ctx.beginPath();
        ctx.moveTo(x,390);
        ctx.lineTo(x+70,240+(i%3)*30);
        ctx.lineTo(x+155,390);
        ctx.fill();
    }

    ctx.fillStyle = "#e9c77d";
    ctx.fillRect(760,75,48,48);

    ctx.fillStyle = "#493c2d";
    ctx.fillRect(0,431,W,109);

    ctx.fillStyle = "#84915a";
    ctx.fillRect(0,431,W,8);

    for(let i=0;i<40;i++) {
        ctx.fillStyle = i%2 ? "#62503a" : "#786044";
        ctx.fillRect(i*27,450+(i%3)*15,15,5);
    }
}

function drawPlayer() {
    let p = player;

    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.scale(p.face,1);

    ctx.fillStyle = "#25211d";
    ctx.fillRect(-11,0,22,5);

    ctx.fillStyle = "#b18a54";
    ctx.fillRect(-9,-34,18,p.crouch?22:26);

    ctx.fillStyle = "#d7a477";
    ctx.fillRect(-8,-49,16,15);

    ctx.fillStyle = "#3a2821";
    ctx.fillRect(-10,-52,20,6);

    ctx.fillStyle = "#e9d0a6";
    ctx.fillRect(2,-44,3,3);

    ctx.fillStyle = "#61402a";
    ctx.fillRect(-8,-12,7,12);
    ctx.fillRect(2,-12,7,12);

    ctx.strokeStyle = weapon===1 ? "#d9d2a2" : "#ded6bd";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(8,-30);
    ctx.lineTo(weapon===2?42:weapon===1?32:27,-36);
    ctx.stroke();

    ctx.restore();
}

function drawEnemies() {
    enemies.forEach(e=>{
        ctx.fillStyle = "#38251c";
        ctx.fillRect(e.x-14,e.y-35,28,30);

        ctx.fillStyle = "#718c45";
        ctx.fillRect(e.x-12,e.y-38,24,24);

        ctx.fillStyle = "#f7d66b";
        ctx.fillRect(e.x+3,e.y-31,4,4);

        ctx.fillStyle = "#241a15";
        ctx.fillRect(e.x-9,e.y-7,7,10);
        ctx.fillRect(e.x+3,e.y-7,7,10);

        ctx.fillStyle = "#311f19";
        ctx.fillRect(e.x-16,e.y-47,32,4);

        ctx.fillStyle = "#e45d4b";
        ctx.fillRect(e.x-16,e.y-47,
            32*Math.max(0,e.hp/e.max),4);
    });
}

function draw() {
    drawBackground();

    if(!player) return;

    drawEnemies();
    drawPlayer();

    bullets.forEach(b=>{
        ctx.fillStyle = "#f1d18b";
        ctx.fillRect(b.x-7,b.y-2,15,4);
    });

    particles.forEach(p=>{
        ctx.globalAlpha = Math.max(0,p.life*2);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x,p.y,4,4);
    });

    ctx.globalAlpha = 1;

    ctx.fillStyle = "#293c3d";
    ctx.fillRect(18,18,220,8);

    ctx.fillStyle = "#d65d4c";
    ctx.fillRect(18,18,220*player.hp/player.maxHp,8);

    ctx.fillStyle = "#e6c15f";
    ctx.fillRect(18,31,220*xp/maxXp,5);

    document.getElementById("era").textContent =
        `远古石器时代 · 阶段 ${stage}/5`;

    document.getElementById("hp").textContent =
        `生命：${Math.ceil(player.hp)}/${player.maxHp}`;

    document.getElementById("xp").textContent =
        `经验：${Math.floor(xp)}/${maxXp}`;

    document.getElementById("kills").textContent =
        `本阶段击杀：${kills} · 累计：${totalKills}`;

    document.getElementById("weapon").textContent =
        `武器：${weapons[weapon].name}`;
}

function loop(time) {
    let dt = Math.min(0.033,(time-lastTime)/1000);
    lastTime = time;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

window.addEventListener("keydown",e=>{
    keys[e.key] = true;

    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) {
        e.preventDefault();
    }
});

window.addEventListener("keyup",e=>{
    keys[e.key] = false;
});

canvas.addEventListener("mousemove",e=>{
    let rect = canvas.getBoundingClientRect();

    mouse.x = (e.clientX-rect.left)*W/rect.width;
    mouse.y = (e.clientY-rect.top)*H/rect.height;

    if(selected) {
        player.face = mouse.x >= player.x ? 1 : -1;
    }
});

canvas.addEventListener("mousedown",e=>{
    if(e.button===0) {
        mouse.down = true;
        if(weapon===1) attack();
    }

    if(e.button===2) attack(true);
});

window.addEventListener("mouseup",()=>{
    mouse.down = false;
});

canvas.addEventListener("contextmenu",e=>{
    e.preventDefault();
});

restartGame();
requestAnimationFrame(loop);
