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
const FrameW = 376;                       // one frame of the sheet, in sheet pixels
const FrameH = 296;

const PlayerWidth  = 64;                       // hitbox, unchanged
const PlayerHeight = PlayerWidth * 304 / 224;  // hitbox, unchanged (about 86.86)

// Frame numbers count left to right, top to bottom (0 to 14)
//   row 1: 0  1  2  3  4
//   row 2: 5  6  7  8  9
//   row 3: 10 11 12 13 14
//  row 4: 20 21 22           swinging
//row 5: 25 26 27           digging: grass, metal, stone
        const SheetScale  = PlayerWidth / 224;  // keeps the gnome the same size on screen
        const PivotX      = 188;                // frame x that sits in the middle of the hitbox
        const DrawOffsetY = 4;                  // sheet px, puts the feet where they were before

const IdleFrame    = 0;                   // standing still
const WalkFrames   = [1, 2, 3, 4, 5];     // walk cycle
const CrouchFrame  = 6;                   // right before leaving the ground
const RiseFrames   = [7, 8];              // going up (first half, second half)
const FallFrames   = [11, 12, 13, 14];    // the tumble poses
const SpinStart    = 0.6;                 // fraction of the drop spent stepping through the poses once;
const ShootFrames   = [15, 16];            // shooting (first pose, second pose)
const SwingFrames   = [20, 21, 22];        // shovel swing (start, full slash, fading slash)
const DigGrassFrame = 25;                  // shovel hitting grass floor
const DigMetalFrame = 26;                  // shovel hitting metal floor
const DigStoneFrame = 27;                  // shovel hitting stone floor
                                          // after that they loop until landing

const AnimDelay = 6;          // game steps per animation frame (bigger = slower)
const CrouchLength = 5;       // game steps spent crouching before a ground jump
let falling = false;
let PreviousPlayerY;
let PreviousPlayerX;

let SheetImg = null;

// ---------- State ----------
let PlayerX = 200;                        // position inside the CURRENT ROOM, from its left edge
let PlayerY = 600;                        
let StartY = PlayerY;       

// ---------- Attacking ----------
const AttackFrames = [20, 21, 22];

const AttackDuration = AnimDelay * 3;

let Attacking = false;
let AttackKeyWasDown = false;
let AttackTimer = 0;

let AttackHitTargets = new Set();

// Enemies already hit during this attack
let AttackHitTargets = new Set();                   


const WalkSpeed = 2;                      // units per game step
let JumpSpeed = 3;
const JumpHeight = 300;
let FallSpeed = 2;
const GravConstant = 0.07;

let PlayerJump = false;      // true while rising
let PlayerOnGround = true;
let PlayerMove = false;      // true while an arrow key is moving the character
let LeftPlayer = false;      // true = facing left
let LandingY = StartY;
let FallStartY = StartY - JumpHeight;     // where the fall began (the top of the jump)

let AnimTimer = 0;
let AnimIndex = 0;
let CrouchTimer = 0;          // counts down while crouching
let Spinning = false;         // true once the fall has reached the looping spin
let StateName = "idle";       // only used by the debug text
let CurrentFrame = 0;         // the sprite frame that gets drawn

let HurtTimer = 0;            // steps of "can't be hurt again" after a hit
let HitsTaken = 0;

function InitPlayer()
{
    SheetImg = new Image();
    SheetImg.src = "gnome_sheet_v3.png";

    PlayerX = 200;
    PlayerY = StartY;
    StartY = PlayerY;
}

/////////////////////////////
///
////////////////////////////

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

/////////////////////////////
///
////////////////////////////

/////////////////////////////
///
////////////////////////////
function UpdateAttack()
{
    if (!Attacking) return;

    AttackTimer++;

    if (AttackTimer >= AttackDuration)
    {
        Attacking = false;
        AttackTimer = 0;
    }
}

/////////////////////////////
///
////////////////////////////

// ---------- Moving ----------
function UpdatePlayer()
{
    PreviousPlayerY = PlayerY;
    PreviousPlayerX = PlayerX;
    // Ground check
    PlayerOnGround = (PlayerY >= LandingY - 0.01);

    // Horizontal movement and facing direction
    PlayerMove = false;

    if (keys["arrowleft"])
    {
        LeftPlayer = true;
        PlayerMove = true;
        PlayerX -= WalkSpeed;
    }

    if (keys["arrowright"])
    {
        LeftPlayer = false;
        PlayerMove = true;
        PlayerX += WalkSpeed;
    }
    // Attack input (X key)
    if (keys["x"] && !AttackKeyWasDown)
    {
        StartAttack();
    }

AttackKeyWasDown = keys["x"];

UpdateAttack();

    // Jumping: crouch first when on the ground, jump straight away in the air
    
    if(CrouchTimer > 0)
    {
        CrouchTimer--;
        if(CrouchTimer === 0 ) StartJump();
    } 

    if (JumpRequested)
    {
        if(PlayerOnGround) CrouchTimer = CrouchLength;    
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

/////////////////////////////
///
////////////////////////////

function StartJump()
{
    // Reset all variables that change during a jump, so that each jump starts in the same manner
    PlayerJump = true;
    StartY = PlayerY;
    AnimIndex = 0;       // so the fall tumble starts from its first frame
    AnimTimer = 0;
    FallSpeed = 2;
    FallStartY = StartY - JumpHeight;
}


/////////////////////////////
///
////////////////////////////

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

/////////////////////////////
///
////////////////////////////

function Gravity()
{
    let HeightTraversed = PlayerY - FallStartY;
    if(FallSpeed < 8 && HeightTraversed > JumpHeight*2) FallSpeed += GravConstant;
    PlayerY += FallSpeed;
    falling = true;
}

/////////////////////////////
///
////////////////////////////

// ---------- Hooks used by other files ----------

// Puts the player at an edge of the room he just entered ("left" or "right"). Anything else: keep the position.
function PlacePlayerAtEdge(side)
{
    if (side === "left")  PlayerX = 0;
    if (side === "right") PlayerX = CurrentRoom.width - PlayerWidth;
}

/////////////////////////////
///
////////////////////////////

// Stops every jump / animation state (used when loading a save)
function ResetPlayerMotion()
{
    PlayerY = StartY;                      // always put him back on the ground
    PlayerJump = false;
    JumpsUsed = 0;
    CrouchTimer = 0;
    JumpRequested = false;
    InteractRequested = false;
    Spinning = false;
    HurtTimer = 0;
    FallStartY = StartY - JumpHeight;
}

/////////////////////////////
///
////////////////////////////

// An enemy or boss touched the player: knock him away from it. sourceX is the enemy's centre.
function HurtPlayer(sourceX)
{
    if (HurtTimer > 0) return;

    HurtTimer = 60;
    HitsTaken++;

    let away = (PlayerX + PlayerWidth / 2 < sourceX) ? -1 : 1;
    PlayerX += away * 80;
    PlayerX = Math.max(0, Math.min(PlayerX, CurrentRoom.width - PlayerWidth));
}

/////////////////////////////
///
////////////////////////////

function GetAttackHitbox()
{
    if (!Attacking) return null;

    // Damage is only active during the middle animation frame
    if (AttackTimer < AnimDelay || AttackTimer >= AnimDelay * 2)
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

/////////////////////////////
///
////////////////////////////

// While a dialogue is open the player just stands there
function FreezePlayer()
{
    PlayerMove = false;
    AnimatePlayer();
}

// ---------- Animation ----------

// Steps through a list of frames at the animation speed and returns the current one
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

// Picks the sprite frame for this step (DrawPlayer() uses it)
function AnimatePlayer()
{
    CurrentFrame = ChooseFrame();
}

function ChooseFrame()
{
    // 1. Crouching just before a jump
    if (CrouchTimer > 0) { StateName = "crouch"; return CrouchFrame; }

// 2. Attacking
    if (Attacking)
    {   
        StateName = "attacking";

        let index = Math.floor(AttackTimer / AnimDelay);

        return AttackFrames[Math.min(index, AttackFrames.length - 1)];
    }
    // 3. In the air
    if (!PlayerOnGround)
    {
        if (PlayerJump)
        {
            // Going up: first half of the rise uses one frame, second half the other
            StateName = "rising";
            let risen = StartY - PlayerY;
            return (risen < JumpHeight / 2) ? RiseFrames[0] : RiseFrames[1];
        }

        // Coming down. Progress is how far down he has dropped (0 at the top, 1 at the ground).
        let total = LandingY - FallStartY;
        let progress = (total > 0) ? (PlayerY - FallStartY) / total : 1;
        progress = Math.max(0, Math.min(1, progress));


        // First part: step through all the tumble poses once, ending on the last one
        if (progress < SpinStart)
        {
            StateName = "tumble steps";
            Spinning = false;
            let index = Math.floor(progress / SpinStart * FallFrames.length);
            return FallFrames[Math.min(index, FallFrames.length - 1)];
        }

        // Rest of the drop: keep cycling through the poses, continuing from the last one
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
    if (PlayerMove) { StateName = "walking"; return Animate(WalkFrames); }

    StateName = "idle";
    AnimIndex = 0;
    AnimTimer = 0;
    return IdleFrame;
}

// ---------- Drawing ----------
function DrawPlayer()
{
    if (!SheetImg.complete || SheetImg.naturalWidth === 0) return;     // sheet not loaded yet

    UseWorldSpace(1);

    let col = CurrentFrame % SheetCols;
    let row = Math.floor(CurrentFrame / SheetCols);

    ctx.save();

    // Blink while recovering from a hit
    if (HurtTimer > 0 && Math.floor(HurtTimer / 5) % 2 === 0) ctx.globalAlpha = 0.4;

    ctx.translate(PlayerX + PlayerWidth / 2, PlayerY);   // middle of the hitbox
        if (LeftPlayer) ctx.scale(-1, 1);                    // mirror to face left
        ctx.drawImage(SheetImg,
            col * FrameW, row * FrameH, FrameW, FrameH,
            -PivotX * SheetScale, DrawOffsetY * SheetScale,
            FrameW * SheetScale, FrameH * SheetScale);
    ctx.restore();
}
