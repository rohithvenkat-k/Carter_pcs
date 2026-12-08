const IhellEntities = (() => {
    function loadImg(src) {
        const img = new Image();
        img.src = src;
        return img;
    }

    const SPRITES = {
        carter: loadImg("../assets/sprites/character/carter.png"),
        androidbot: loadImg("../assets/sprites/obstacles/androidbot.png"),
        ddr1: loadImg("../assets/sprites/obstacles/ddr1.png"),
        ddr2: loadImg("../assets/sprites/obstacles/ddr2.png"),
        ddr3: loadImg("../assets/sprites/obstacles/ddr3.png"),
        ddr4: loadImg("../assets/sprites/obstacles/ddr4.png"),
        ddr5: loadImg("../assets/sprites/obstacles/ddr5.png"),
        rtx1080ti: loadImg("../assets/sprites/obstacles/rtx1080ti.png"),
        rtx2090: loadImg("../assets/sprites/obstacles/rtx2090.png"),
        rtx3090: loadImg("../assets/sprites/obstacles/rtx3090.png"),
        rtx4090: loadImg("../assets/sprites/obstacles/rtx4090.png"),
        rtx5090: loadImg("../assets/sprites/obstacles/rtx5090.png")
    };
    const PHONE_IMGS = {};
    IHELL_IPHONES.forEach(p => {
        PHONE_IMGS[p.name] = loadImg(p.img);
    });
    function createPlatForm(cfg) {
        return {
            id: cfg.id || "",
            x: cfg.x,
            y: cfg.y,
            w: cfg.w,
            h: cfg.h,
            kind: cfg.kind || "solid",
            sprite: cfg.label || "",
            speed: cfg.speed || 0,
            moveAxis:cfg.moveAxis || "x",
            moveRange: cfg.moveRange || 0,
            moveSpeed: cfg.moveSpeed || 0.03,
            phase: cfg.phase || 0,
            originX: cfg.x,
            originY: cfg.y,
            dx: 0,
            dy: 0,
            broken: false,
            visible: true,
            alpha: 1,
            switched: cfg.switched || null
        };
    }

    function updatePlatform(p, dt, clock, acticatedSwitches) {
        p.dx = 0;
        p.dy = 0;
        if (p.kind === "switch_bridge") {
            p.visible = acticatedSwitches.includes(p.switchId);
            return;
        }
        if (p.kind === "moving") {
            const prevX = p.x;
            const prevY = p.y;
            const offset = Math.sin(clock * p.moveSpeed + p.phase) * p.moveRange;
            if (p.moveAxis === "x") p.x = p.originX + offset;
            else p.y = p.originY + offset;
            p.dx = p.x - prevX;
            p.dy = p.y - prevY;
        } else if (p.kind === "collapse") {
            if(p.triggered && !p.broken) {
                p.timer += dt;
                if (p.timer >= 28) {
                    p.broken = true;
                    p.time = 0;
                }
            } else if (p.broken) {
                p.timer += dt;
                if (p.timer >= 180){
                    p.broken = false;
                    p.triggered = false;
                    p.timer = 0;
                }
            }
        } else if (p.kind === "disappear") {
            const cycle = (clock * 0.025 + p.phase) % (Math.PI * 2);
            const s = Math.sin(cycle);
            p.visible = s > -0.25;
            p.alpha = p.visible ? Math.min(1, (s + 0.25) * 2.5) : 0.14;
        } else if(p.kind === "fake") {
            if (p.triggered) {
                p.alpha = Math.max(0.15, p.alpha - 0.06 * dt);
            }
        }
    }
    function isPlatformSolid(p) {
        if (p.kind === "fake") return false;
        if (p.kind === "collapse" && p.broken) return false;
        if ((p.kind === "disappear" || p.kind === "switch_bridge") && !p.visible) return false;
        return true;
    }
    function drawPlatform(ctx, p, clock) {
        if (p.kind === "switch_bridge" && !p.visible) {
            ctx.save();
            ctx.strokeStyle = "rgba(88, 166, 255, 0.28)";
            ctx.setLineDash([6, 6]);
            ctx.strokeRect(p.x, p.y, p.w, p.h);
            ctx.restore();
            return;
        }
        if (p.kind === "collapse" && p.broken) {
            ctx.save();
            ctx.strokeStyle = "rgba(255, 123, 114, 0.25)";
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(p.x, p.y, p.w, p.h);
            ctx.restore();
            return;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        let shakeX = 0;
        if (p.kind === "collapse" && p.triggered && !p.broken) {
            shakeX = (Math.random() - 0.5) * 5;
        }
        const drawX = p.x + shakeX;
        const drawY = p.y;
        if (p.sprite && SPRITES[p.sprite] && SPRITE[p.sprite].complete && SPRITE[p.sprite].naturalWidth > 0){
            ctx.drawImage(SPRITES[p.sprite], drawX, drawY, p.w, p.h);
        } else {
            let fill = "#2b191d";
            let stroke = "#6e353d";
            if (p.kind === "slippery") {
                fill = "#16324a";
                stroke = "#58a6ff";
            } else if (p.kind === "conveyor") {
                fill = "#2d2414";
                stroke = "#f2cc60";
            } else if (p.kind === "switch_bridge") {
                fill = "#132c42";
                stroke = "#388bfd";
            } else if (p.kind === "fake_wall") {
                fill = "#261519";
                stroke = "#4d2329";
            }
            ctx.fillStyle = fill;
            ctx.fillRect(drawX, drawY, p.w, p.h);
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 2;
            ctx.strokeRect(drawX, drawY, p.w, p.h);
            ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
            for (let gx = drawX + 10; gx < drawX + p.w - 8; gx += 22) {
                ctx.fillRect(gx, drawY + 4, 8, p.h - 8);
            }
        }
        if (p.kind === "conveyor") {
            ctx.fillStyle = "#f2cc60";
            const dir = Math.sign(p.speed) || 1;
            const shift = ((clock * Math.abs(p.speed) * 1.5) % 24) * dir;
            for (let cx = drawX + 12; cx < drawX + p.w - 12; cx += 24) {
                const ax = cx + shift;
                if (ax > drawX + 6 && ax < drawX + p.w - 6) {
                    ctx.fillText (dir > 0 ? ">>" : "<<", ax, drawY + p.h / 2 + 4);
                }
            }
        }
        if (p.kind === "slippery" ) {
            ctx.fillStyle = "rgba(121, 192, 255, 0.35)";
            ctx.fillRect(drawX + 2, drawPlatform, p.w - 4, 5);
        }
        ctx.restore();
    }
    return {
        SPRITES,
        PHONE_IMGS,
        createPlatform,
        updatePlatform,
        isPlatformSolid,
        drawPlatform
    };
})();