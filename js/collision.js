
// =====================================================================
//  collision.js
// =====================================================================

let PlayerHitbox;

function InitCollision()
{
    FloorY = StartY + PlayerHeight;
}

// =====================================================================
//  RECTANGLES
// =====================================================================

function PlayerRect()
{
    return {
        x: PlayerX + 10,
        y: PlayerY + 6,
        w: PlayerWidth - 20,
        h: PlayerHeight - 6
    };
}

function RectsOverlap(a, b)
{
    return a.x < b.x + b.w &&
           a.x + a.w > b.x &&
           a.y < b.y + b.h &&
           a.y + a.h > b.y;
}

function TouchesPlayer(rect)
{
    return RectsOverlap(PlayerRect(), rect);
}

// =====================================================================
//  ATTACK COLLISION
// =====================================================================

function CheckAttackCollisions()
{
    let hitbox = GetAttackHitbox();

    if (!hitbox)
        return;

    // Convert the attack hitbox to the same format as our other rectangles.
    let attackRect = {
        x: hitbox.x,
        y: hitbox.y,
        w: hitbox.width,
        h: hitbox.height
    };

    for (let enemy of Enemies)
    {
        if (enemy.dead || AttackHitTargets.has(enemy))
            continue;

        if (RectsOverlap(attackRect, EnemyRect(enemy)))
        {
            AttackHitTargets.add(enemy);

            enemy.health -= 1;

            if (enemy.health <= 0)
                enemy.dead = true;
        }
    }
}

// =====================================================================
//  PLATFORM COLLISION
// =====================================================================

function CheckPlatformCollision()
{
    PlayerHitbox = PlayerRect();

    let right = PlayerHitbox.x + PlayerHitbox.w;
    let left = PlayerHitbox.x;

    LandingY = FloorY - PlayerHeight;

    for (let platform of Platforms)
    {
        let prevLeft = PreviousPlayerX + 10;
        let prevRight = PreviousPlayerX + PlayerWidth - 10;

        if (PlayerHitbox.y + PlayerHitbox.h > platform.surface &&
            PlayerHitbox.y < platform.y + platform.height)
        {
            if (prevRight <= platform.x && right > platform.x)
                PlayerX = platform.x - (PlayerWidth - 10);
            else if (prevLeft >= platform.x + platform.width &&
                     left < platform.x + platform.width)
                PlayerX = platform.x + platform.width - 10;
        }

        if (right < platform.x || left > platform.x + platform.width)
            continue;

        // Bump head against platform underside.
        if (PlayerJump &&
            PlayerY <= platform.y + platform.height &&
            PreviousPlayerY > platform.y + platform.height)
        {
            PlayerY = platform.y + platform.height;
            FallStartY = PlayerY;
            PlayerJump = false;
        }

        // Land on platform.
        if (PreviousPlayerY + PlayerHeight <= platform.surface + 0.01 &&
            platform.surface < LandingY)
        {
            LandingY = platform.surface - PlayerHeight;
        }
    }
}

// =====================================================================
//  WORLD COLLISION
// =====================================================================

function ResolveCollisions()
{
    let maxX = CurrentRoom.width - PlayerWidth;

    if (PlayerX > maxX && CurrentRoom.exits.right)
        ChangeRoom(CurrentRoom.exits.right, "left");
    else if (PlayerX < 0 && CurrentRoom.exits.left)
        ChangeRoom(CurrentRoom.exits.left, "right");

    PlayerX = Math.max(0, Math.min(PlayerX, CurrentRoom.width - PlayerWidth));
    PlayerY = Math.max(0, Math.min(PlayerY, RoomHeight() - PlayerHeight));

    if (PlayerY > LandingY)
        PlayerY = LandingY;

    PlayerOnGround = PlayerY >= LandingY - 0.01;
}
