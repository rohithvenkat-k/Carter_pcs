const IhellPhysics = (() => {
    function overlap(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function stepPlayer(player, keys, platfomrs, zones, dt, callbacks) {
        let inGravityFlip = false;
        let inReverseZone = false;
        for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            if(overlap(player, z)) {
                if(z.type === "gravity_flip") inGravityFlip = true;
                if(z.type === "reverse_controls") inReverseZone = true;
            }
        }
        if (inGravityFlip !== player.gravityFlipped) {
            player.gravityFlipped = inGravityFlip;
            player.gravDir = inGravityFlip ?-1 : 1;
            player.grounded = false;
            IhellAudio.gravityFlip();
        }
        player.controlsReversed = inReverseZone;
        let moveDir = 0;
        if (keys.left) moveDir -= 1;
        if (keys.right) moveDir += 1;
        if (player.controlsReversed) moveDir *= -1;

        const accel = player.onIce ? 0.24 : 0.72;
        const maxSpeed = 4.9;
        const friction = player.onIce ? 0.965 : 0.78;

        if(moveDir !== 0) {
            player.vx += moveDir * accel * dt;
            player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));
            player.facing = moveDir;
        } else {
            player.vx *= Math.pow(friction, dt);
            if (Math.abs(player.vx) < 0.08) player.vx = 0;
        }
        if (player.grounded) {
            player.coyoteTimer = 7;
        } else if (player.coyoteTimer > 0) {
            player.coyoteTimer -= dt;
        }

        if (keys.jumpBuffer > 0) {
            keys.jumpBuffer -= dt;
            if (player.jumpBuffer > 0) {
                player.vy = -10.6 * player.gravDir;
                player.grounded = false;
                player.coyoteTimer = 0;
                keys.jumpBuffer = 0;
                IhellAudio.jump();
            }
        }

        const gravity = 0.52 * player.gravDir;
        player.vy += gravity * dt;
        player.vy = Math.max(-13, Math.min(13, player.vy));

        player.x += (player.vx + player.carryVx) * dt;
        for (let i = 0; i < platfomrs.length; i++){
            const p = platforms[i];
            if (!IhellEntities.isPlaatformSolid(p)) {
                if (p.kind === "fake" && overlap(player, p) && !p.triggred) {
                    p.triggred = true;
                    IhellAudio.troll();
                    callbacks.onTrap("Fake scrap platform! It wasn't even bolted down!");
                }
                continue;
            }
            if (overlap(player, p)) {
                const totalVx = player.vx + player.carryVx;
                if (totalVx > 0) {
                    player.x = p.x - player.w;
                    player.vx = 0;
                } else if (totalVx < 0) {
                    player.x = p.x + p.w;
                    player.vx = 0;
                }
            }
        }
        const wasGrounded = player.grounded;
        player.grounded = false;
        player.onIce = false;
        player.carryVx = 0;

        player.y += player.vy * dt;
        for(let i = 0; i < platforms.length; i++){
            const p = platforms[i];
            if(!IhellEntities.isPlaatformSolid(p)){
                if (p.kind === "fake" && overlap(player,p) && !p.triggered){
                    p.triggered = true;
                    IhellAudio.troll();
                    callbacks.onTrap("Fake platform! Classic CarterPCs trap!");
                }
                continue;
            }
            if(overlap(player, p)){
                if(player.vy * player.gravDir > 0){
                    if(player.gravDir === 1) player.y = p.y - player.h;
                    else player.y = p.y + p.h;

                    if (!wasGrounded && Math.abs(player.vy) > 2.5) IhellAudio.land();
                    player.vy = 0;
                    player.grounded = true;

                    if (p.kind === "slippery") player.onIce = true;
                    if (p.kind === "conveyor") player.carryVx = p.speed;
                    if(p.kind === "moving"){
                        player.x += p.dx;
                        player.y += p.dy;
                    }
                    if (p.kind === "collapse" && !p.triggered){
                        p.triggered = true;
                        IhellAudio.crack();
                    }
                } else if (player.vy * player.gravDir < 0){
                    if (player.gravDir === 1) player.y = p.y + p.h;
                    else player.y = p.y - player.h;
                    player.vy = 0;
                }
            }
        }
    }
    return { overlap, stepPlayer };
})();