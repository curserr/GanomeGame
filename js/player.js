
// =====================================================================
//  player.js  -  the player: movement, jumping, sprite animation, drawing
//
//  All positions are in world units, measured from the left edge of the CURRENT ROOM.
//  Per game step the order is (see main.js):
//     UpdatePlayer()  ->  ResolveCollisions() [collision.js]  ->  AnimatePlayer()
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

const AttackMoveMultiplier = 0.35;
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
//  Initialization
// =====================================================================

function InitPlayer()
{
    SheetImg = new Image();
    SheetImg.src = "gnome_sheet_v3.png";

    PlayerX = 200;
    PlayerY = StartY;
    StartY = PlayerY;
}


// =====================================================================
//  Attacking
// =====================================================================

function StartAttack()
{
    if (Attacking || !PlayerOnGround || CrouchTimer > 0)
        return;

    Attacking = true;
    AttackTimer = 0;

    AttackHitTargets.clear();

    AnimIndex = 0;
    AnimTimer = 0;
}


function UpdateAttack()
{
    if (!Attacking) return;

    AttackTimer++;

    // Keep the final frame active for its full duration.
    if (AttackTimer > AttackDuration)
    {
        Attacking = false;
        AttackTimer = 0;
    }
}


// Returns the current attack hitbox, or null if damage is inactive.
function GetAttackHitbox()
{
    if (!Attacking) return null;

    // Damage is only active during the middle animation frame.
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
//  Moving
// =====================================================================

function UpdatePlayer()
{
    PreviousPlayerY = PlayerY;
    PreviousPlayerX = PlayerX;

    // Ground check
    PlayerOnGround = (PlayerY >= LandingY - 0.01);

    // Attack input must be processed before movement,
    // so reduced movement applies immediately.
    if (AttackRequested)
    {
        StartAttack();
        AttackRequested = false;
    }

    UpdateAttack();

    // Horizontal movement and facing direction
    PlayerMove = false;

    let MoveSpeed = Attacking
        ? WalkSpeed * AttackMoveMultiplier
        : WalkSpeed;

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

    // Jumping: crouch first when on the ground.
    // Jumping is disabled while attacking.
    if (CrouchTimer > 0 && !Attacking)
    {
        CrouchTimer--;

        if (CrouchTimer === 0)
            StartJump();
    }

    if (JumpRequested)
    {
        if (PlayerOnGround && !Attacking)
            CrouchTimer = CrouchLength;
    }

    JumpRequested = false;

    // Rising or falling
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
//  Jumping
// =====================================================================

function StartJump()
{
    // Reset all variables that change during a jump.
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
//  Hooks used by other files
// =====================================================================

// Puts the player at an edge of the room he just entered.
function PlacePlayerAtEdge(side)
{
    if (side === "left")
        PlayerX = 0;

    if (side === "right")
        PlayerX = CurrentRoom.width - PlayerWidth;
}


// Stops every jump / animation state (used when loading a save).
function ResetPlayerMotion()
{
    PlayerY = StartY;

    PlayerJump = false;
    JumpsUsed = 0;

    CrouchTimer = 0;
    JumpRequested = false;
    InteractRequested = false;
    AttackRequested = false;

    Attacking = false;
    AttackTimer = 0;
    AttackHitTargets.clear();

    Spinning = false;
    HurtTimer = 0;

    FallStartY = StartY - JumpHeight;
}


// An enemy or boss touched the player: knock him away from it.
function HurtPlayer(sourceX)
{
    if (HurtTimer > 0) return;

    HurtTimer = 60;
    HitsTaken++;

    let away = (PlayerX + PlayerWidth / 2 < sourceX) ? -1 : 1;

    PlayerX += away * 80;

    PlayerX = Math.max(
        0,
        Math.min(PlayerX, CurrentRoom.width - PlayerWidth)
    );
}


// While a dialogue is open the player just stands there.
function FreezePlayer()
{
    PlayerMove = false;
    AnimatePlayer();
}


// =====================================================================
//  Animation
// =====================================================================

// Steps through a list of frames at the animation speed and returns the current one.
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


// Picks the sprite frame for this step.
function AnimatePlayer()
{
    CurrentFrame = ChooseFrame();
}


function ChooseFrame()
{
    // 1. Crouching just before a jump
    if (CrouchTimer > 0)
    {
        StateName = "crouch";
        return CrouchFrame;
    }

    // 2. Attacking
    if (Attacking)
    {
        StateName = "attacking";

        let index = Math.floor(AttackTimer / AttackAnimDelay);

        return AttackFrames[
            Math.min(index, AttackFrames.length - 1)
        ];
    }

    // 3. In the air
    if (!PlayerOnGround)
    {
        if (PlayerJump)
        {
            // Going up: first half of the rise uses one frame,
            // second half the other.
            StateName = "rising";

            let risen = StartY - PlayerY;

            return (risen < JumpHeight / 2)
                ? RiseFrames[0]
                : RiseFrames[1];
        }

        // Coming down.
        let total = LandingY - FallStartY;

        let progress = (total > 0)
            ? (PlayerY - FallStartY) / total
            : 1;

        progress = Math.max(0, Math.min(1, progress));

        // First part: step through all tumble poses once.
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

        // Rest of the drop: keep cycling through the poses.
        if (!Spinning)
        {
            Spinning = true;
            AnimIndex = FallFrames.length - 1;
            AnimTimer = 0;
        }

        StateName = "spinning";

        return Animate(FallFrames);
    }

    // 4. On the ground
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
//  Drawing
// =====================================================================

function DrawPlayer()
{
    if (!SheetImg.complete || SheetImg.naturalWidth === 0)
        return;

    UseWorldSpace(1);

    let col = CurrentFrame % SheetCols;
    let row = Math.floor(CurrentFrame / SheetCols);

    ctx.save();

    // Blink while recovering from a hit.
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
