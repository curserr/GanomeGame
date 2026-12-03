
// =====================================================================
//  player.js - the player: movement, jumping, sprite animation, drawing
// =====================================================================

// ---------- Sprite sheet ----------
const SheetCols = 5;
const SheetRows = 6;
const FrameW = 376;
const FrameH = 296;

const PlayerWidth  = 64;
const PlayerHeight = PlayerWidth * 304 / 224;

const SheetScale  = PlayerWidth / 224;
const PivotX      = 188;
const DrawOffsetY = 4;

const IdleFrame    = 0;
const WalkFrames   = [1, 2, 3, 4, 5];
const CrouchFrame  = 6;
const RiseFrames   = [7, 8];
const FallFrames   = [11, 12, 13, 14];
const SpinStart    = 0.6;
const ShootFrames  = [15, 16];
const SwingFrames  = [20, 21, 22];

const DigGrassFrame = 25;
const DigMetalFrame = 26;
const DigStoneFrame = 27;

const AnimDelay = 6;
const CrouchLength = 5;

let falling = false;
let PreviousPlayerY;
let PreviousPlayerX;

let SheetImg = null;

// ---------- State ----------
let PlayerX = 200;
let PlayerY = 600;
let StartY = PlayerY;

// ---------- Attacking ----------
const AttackFrames = [20, 21, 22];

const AttackMoveMultiplier = 0.5;
const AttackAnimDelay = 8;
const AttackDuration = AttackAnimDelay * AttackFrames.length;

let Attacking = false;
let AttackTimer = 0;

let AttackHitTargets = new Set();

// ---------- Movement ----------
const WalkSpeed = 2;
let JumpSpeed = 3;
const JumpHeight = 300;
let FallSpeed = 2;
const GravConstant = 0.07;

let PlayerJump = false;
let PlayerOnGround = true;
let PlayerMove = false;
let LeftPlayer = false;

let LandingY = StartY;
let FallStartY = StartY - JumpHeight;


// ---------- Zap projectile ----------
let ZapImg = null;
let ZapReleased = false;

let ZapActive = false;
let ZapX = 0;
let ZapY = 0;
let ZapDirection = 1;

const ZapSpeed = 8;
const ZapWidth = 90;
const ZapHeight = ZapWidth * 772 / 2038;

// ---------- Throwing ----------
let Throwing = false;
let ThrowTimer = 0;

const ThrowAnimDelay = 8;
const ThrowDuration = ThrowAnimDelay * ShootFrames.length;

// ---------- Animation state ----------
let AnimTimer = 0;
let AnimIndex = 0;
let CrouchTimer = 0;
let Spinning = false;
let StateName = "idle";
let CurrentFrame = 0;

// ---------- Damage state ----------
let HurtTimer = 0;
let HitsTaken = 0;

// =====================================================================
// Initialization
// =====================================================================

function InitPlayer()
{
    SheetImg = new Image();
    SheetImg.src = "gnome_sheet_v3.png";
    ZapImg = new Image();
    ZapImg.src = "gnomezap.webp";

    PlayerX = 200;
    PlayerY = StartY;
    StartY = PlayerY;
}

// =====================================================================
// Attacking
// =====================================================================

function StartAttack()
{
    if (Attacking || Throwing || !PlayerOnGround || CrouchTimer > 0)
    return;

    Attacking = true;
    AttackTimer = 0;

    AttackHitTargets.clear();

    AnimIndex = 0;
    AnimTimer = 0;
}

function StartThrow()
{
    if (Throwing || Attacking || ZapActive ||
        !PlayerOnGround || CrouchTimer > 0)
        return;

    Throwing = true;
    ThrowTimer = 0;
    ZapReleased = false;
}

function UpdateThrow()
{
    if (!Throwing)
        return;

    ThrowTimer++;

    // Release the projectile halfway through the animation.
    if (ThrowTimer >= ThrowAnimDelay && !ZapReleased)
    {
        ZapActive = true;

        ZapDirection = LeftPlayer ? -1 : 1;

        ZapX = LeftPlayer
            ? PlayerX - ZapWidth
            : PlayerX + PlayerWidth;

        ZapY = PlayerY + 45;

        ZapReleased = true;
    }

    // Finish the throwing animation.
    if (ThrowTimer >= ThrowDuration)
    {
        Throwing = false;
        ThrowTimer = 0;
        ZapReleased = false;
    }
}


function UpdateZap()
{
    if (!ZapActive)
        return;

    ZapX += ZapSpeed * ZapDirection;

    // Remove the projectile when it leaves the room.
    if (ZapX > CurrentRoom.width ||
        ZapX + ZapWidth < 0)
    {
        ZapActive = false;
    }
}


function DrawZap()
{
    if (!ZapActive || !ZapImg.complete || ZapImg.naturalWidth === 0)
        return;

    UseWorldSpace(1);

    ctx.save();

    // Position the projectile around its centre.
    ctx.translate(
        ZapX + ZapWidth / 2,
        ZapY + ZapHeight / 2
    );

    // Flip the projectile when facing left.
    if (ZapDirection === -1)
        ctx.scale(-1, 1);

    ctx.drawImage(
        ZapImg,
        -ZapWidth / 2,
        -ZapHeight / 2,
        ZapWidth,
        ZapHeight
    );

    ctx.restore();
}

function UpdateAttack()
{
    if (!Attacking)
        return;

    AttackTimer++;

    if (AttackTimer > AttackDuration)
    {
        Attacking = false;
        AttackTimer = 0;
    }
}

function GetAttackHitbox()
{
    if (!Attacking)
        return null;

    // Damage is active only during the middle animation frame.
    if (AttackTimer < AttackAnimDelay ||
        AttackTimer >= AttackAnimDelay * 2)
        return null;

    const HitboxWidth = 45;
    const HitboxHeight = 40;

    let x;

    if (LeftPlayer)
        x = PlayerX - HitboxWidth;
    else
        x = PlayerX + PlayerWidth;

    return {
        x: x,
        y: PlayerY + 20,
        width: HitboxWidth,
        height: HitboxHeight
    };
}

// =====================================================================
// Moving
// =====================================================================

function UpdatePlayer()
{
    if (HurtTimer > 0)  HurtTimer--;

    PreviousPlayerY = PlayerY;
    PreviousPlayerX = PlayerX;

    PlayerOnGround = (PlayerY >= LandingY - 0.01);

    // Attack input.
    if (AttackRequested)
    {
        StartAttack();
        AttackRequested = false;
    }   

    // Zap input.
    if (ZapRequested)
    {
        StartThrow();
        ZapRequested = false;
    }

    UpdateAttack();
    UpdateThrow();
    UpdateZap();


    // Check whether the attack connects with anything.
    CheckAttackCollisions();

    // Horizontal movement.
    PlayerMove = false;

    let MoveSpeed = Attacking ? WalkSpeed * AttackMoveMultiplier : WalkSpeed;

    if (keys["arrowleft"])
    {
        if (!Attacking)
            LeftPlayer = true;

        PlayerMove = true;
        PlayerX -= MoveSpeed;
    }

    if (keys["arrowright"])
    {
        if (!Attacking)
            LeftPlayer = false;

        PlayerMove = true;
        PlayerX += MoveSpeed;
    }

    // Crouching before jumping.
    if (CrouchTimer > 0 && !Attacking)
    {
        CrouchTimer--;

        if (CrouchTimer === 0)
            StartJump();
    }

    if (JumpRequested)
    {
        if (if (PlayerOnGround && !Attacking && !Throwing))
            CrouchTimer = CrouchLength;
    }

    JumpRequested = false;

    // Rising or falling.
    if (PlayerJump)
    {
        Jump();
    }
    else if (PlayerY < LandingY)
    {
        Gravity();
    }
    else
    {
        falling = false;
    }
}

// =====================================================================
// Jumping
// =====================================================================

function StartJump()
{
    PlayerJump = true;
    StartY = PlayerY;

    AnimIndex = 0;
    AnimTimer = 0;

    FallSpeed = 2;
    FallStartY = StartY - JumpHeight;
}

function Jump()
{
    if (PlayerY > FallStartY)
    {
        PlayerY -= JumpSpeed;
    }
    else
    {
        PlayerJump = false;
        FallStartY = PlayerY;
    }
}

function Gravity()
{
    let HeightTraversed = PlayerY - FallStartY;

    if (FallSpeed < 8 && HeightTraversed > JumpHeight * 2)
        FallSpeed += GravConstant;

    PlayerY += FallSpeed;
    falling = true;
}

// =====================================================================
// Hooks used by other files
// =====================================================================

function PlacePlayerAtEdge(side)
{
    if (side === "left")
        PlayerX = 0;

    if (side === "right")
        PlayerX = CurrentRoom.width - PlayerWidth;
}

function ResetPlayerMotion()
{
    PlayerY = StartY;

    PlayerJump = false;
    JumpsUsed = 0;

    CrouchTimer = 0;
    JumpRequested = false;
    InteractRequested = false;
    AttackRequested = false;
    Throwing = false;
    ThrowTimer = 0;
    ZapReleased = false;
    ZapActive = false;

    Attacking = false;
    AttackTimer = 0;
    AttackHitTargets.clear();

    Spinning = false;
    HurtTimer = 0;

    FallStartY = StartY - JumpHeight;
}

function HurtPlayer(sourceX)
{
    if (HurtTimer > 0)
        return;

    HurtTimer = 60;
    HitsTaken++;

    let away = (PlayerX + PlayerWidth / 2 < sourceX) ? -1 : 1;

    PlayerX += away * 80;

    PlayerX = Math.max(
        0,
        Math.min(PlayerX, CurrentRoom.width - PlayerWidth)
    );
}

function FreezePlayer()
{
    PlayerMove = false;
    AnimatePlayer();
}

// =====================================================================
// Animation
// =====================================================================

function Animate(list)
{
    AnimTimer++;

    if (AnimTimer >= AnimDelay)
    {
        AnimTimer = 0;
        AnimIndex = (AnimIndex + 1) % list.length;
    }

    return list[AnimIndex % list.length];
}

function AnimatePlayer()
{
    CurrentFrame = ChooseFrame();
}

function ChooseFrame()
{
    // Crouching.
    if (CrouchTimer > 0)
    {
        StateName = "crouch";
        return CrouchFrame;
    }


    // Throwing zap.
    if (Throwing)
    {
        StateName = "throwing";

        let index = Math.floor(ThrowTimer / ThrowAnimDelay);

        return ShootFrames[
            Math.min(index, ShootFrames.length - 1)
        ];
    }

    // Attacking.
    if (Attacking)
    {
        StateName = "attacking";

        let index = Math.floor(AttackTimer / AttackAnimDelay);

        return AttackFrames[
            Math.min(index, AttackFrames.length - 1)
        ];
    }

    // In the air.
    if (!PlayerOnGround)
    {
        if (PlayerJump)
        {
            StateName = "rising";

            let risen = StartY - PlayerY;

            return (risen < JumpHeight / 2)
                ? RiseFrames[0]
                : RiseFrames[1];
        }

        let total = LandingY - FallStartY;

        let progress = (total > 0)
            ? (PlayerY - FallStartY) / total
            : 1;

        progress = Math.max(0, Math.min(1, progress));

        if (progress < SpinStart)
        {
            StateName = "tumble steps";
            Spinning = false;

            let index = Math.floor(
                progress / SpinStart * FallFrames.length
            );

            return FallFrames[
                Math.min(index, FallFrames.length - 1)
            ];
        }

        if (!Spinning)
        {
            Spinning = true;
            AnimIndex = FallFrames.length - 1;
            AnimTimer = 0;
        }

        StateName = "spinning";

        return Animate(FallFrames);
    }

    // On the ground.
    if (PlayerMove)
    {
        StateName = "walking";
        return Animate(WalkFrames);
    }

    StateName = "idle";

    AnimIndex = 0;
    AnimTimer = 0;

    return IdleFrame;
}

// =====================================================================
// Drawing
// =====================================================================

function DrawPlayer()
{
    if (!SheetImg.complete || SheetImg.naturalWidth === 0)
        return;

    UseWorldSpace(1);

    let col = CurrentFrame % SheetCols;
    let row = Math.floor(CurrentFrame / SheetCols);

    ctx.save();

    if (HurtTimer > 0 && Math.floor(HurtTimer / 5) % 2 === 0)
        ctx.globalAlpha = 0.4;

    ctx.translate(
        PlayerX + PlayerWidth / 2,
        PlayerY
    );

    if (LeftPlayer)
        ctx.scale(-1, 1);

    ctx.drawImage(
        SheetImg,
        col * FrameW,
        row * FrameH,
        FrameW,
        FrameH,
        -PivotX * SheetScale,
        DrawOffsetY * SheetScale,
        FrameW * SheetScale,
        FrameH * SheetScale
    );

    ctx.restore();
}
