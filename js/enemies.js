
// =====================================================================
//  enemies.js - normal enemies
// =====================================================================

const EnemyTypes = {
    snail: {
        emoji: "🐌",
        size: 48,
        speed: 1,
        range: 180,

        update: function(e)
        {
            e.x += e.dir * e.def.speed;

            if (Math.abs(e.x - e.startX) > e.def.range)
                e.dir = -e.dir;
        }
    }
};

// =====================================================================

let Enemies = [];

function InitEnemies()
{
    Enemies = [];
}

// =====================================================================

function SpawnEnemy(typeName, x)
{
    let def = EnemyTypes[typeName];

    if (!def)
        return;

    Enemies.push({
        type: typeName,
        def: def,
        x: x,
        startX: x,
        dir: 1,

        w: def.size,
        h: def.size,

        health: 3,
        dead: false
    });
}

// =====================================================================

function LoadEnemies(room)
{
    Enemies = [];

    for (let spawn of (room.enemies || []))
        SpawnEnemy(spawn.type, spawn.x);
}

// =====================================================================

function EnemyRect(e)
{
    return {
        x: e.x - e.w / 2,
        y: FloorY - e.h,
        w: e.w,
        h: e.h
    };
}

// =====================================================================

function UpdateEnemies()
{
    for (let e of Enemies)
    {
        if (e.dead)
            continue;

        e.def.update(e);

        if (TouchesPlayer(EnemyRect(e)))
            HurtPlayer(e.x);
    }

    // Remove defeated enemies.
    Enemies = Enemies.filter(e => !e.dead);
}

// =====================================================================

function DrawEnemies()
{
    if (Enemies.length === 0)
        return;

    UseWorldSpace(1);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    for (let e of Enemies)
    {
        if (e.dead)
            continue;

        if (e.x < CameraX - 150 || e.x > CameraX + ViewW + 150)
            continue;

        ctx.font = e.def.size + "px serif";
        ctx.fillStyle = "white";
        ctx.fillText(e.def.emoji, e.x, FloorY);
    }
}
