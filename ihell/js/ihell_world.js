const IhellWorld = (() => {
    const registeredZones = [];
    let allPlatforms = [];
    let allHazards = [];
    let allItems = [];
    let allTriggers = [];
    let allSigns = [];
    let fallingScrap = [];

    function registerZone(zoneDef) {
        registeredZones.push(zoneDef);
        (zoneDef.platforms || []).forEach(p => {
            allPlatforms.push(IhellEntities.createPlatform(p));
        });
        (zoneDef.hazards || []).forEach(h => {
            allHazards.push({ ...h});
        });
        (zoneDef.items || []).forEach(it => {
            allItems.push({ ...it, triggered: false});
        });
        (zoneDef.triggeres || []).forEach(tr => {
            allTriggers.push({ ...tr, cooldown: 0});
        });
        (zoneDef.signs || []).forEach(sg => {
            allSigns.push({ ...sg });
        });
    }

    function getZoneAt(y) {
        for (let i = 0; i < registeredZones.length; i++){
            const z = registeredZones[i];
            if (y <= z.bottomY && y >= z.topY) return z; 
        }
        return registeredZones[0] || {name: "ZONE 1: E-WASTE FOOTHILLS", bottomY: 1100, topY: -2000 };
    }

    function getNearbyPlatforms(camX, camY, viewW, viewH) {
        const pad = 280;
        return allPlatforms.filter(p =>
            p.x + p.w >= camX - pad &&
            p.x <= camX + viewW + pad &&
            p.y + p.h >= camY - pad &&
            p.y <= camY + viewH + pad
        );
    }

    function update(dt, clock, camX, camY, viewW, viewH, player, callbacks) {
        const save = IhellStorage.getData();
        const nearbyPlatforms = getNearbyPlatforms(camX, camY, viewW, viewH);

        for (let i = 0; i < nearbyPlatforms.length; i++){
            IhellEntities.updatePlatform(nearbyPlatforms[i], dt, clock, save.activatedSwitches);
        } 

        for (let i = 0; i < allHazards.length; i++){
            const h = allHazards[i];
            if (Math.abs(h.y - player.y) > 950) continue;
            if (h.type === "scrap_spawner") {
                h.timer = (h.timer || 0) - dt;
                if (h.timer <= 0) {
                    h.timer = h.interval || 95;
                    fallingScrap.push({
                        x: h.x + (Math.random() - 0.5) * (h.spread || 80),
                        y: h.y,
                        w: 36,
                        h: 36,
                        vy: h.fallSpeed || 4.4,
                        rot: 0,
                        vrot: (Math.random() - 0.5) * 0.14,
                        sprite: h.sprite || "ddr1",
                        maxY: h.maxY || h.y + 650
                    });
                }
            } else if (h.type === "patrol_bot") {
                h.x += (h.vx || 2.2) * dt;
                if (h.x > h.maxX){ 
                    h.x = h.maxX;
                    h.vx = -Math.abs(h.vx || 2.2);
                } else if (h.x < h.minX) {
                    h.x = h.minX;
                    h.vx = Math.abs(h.vx || 2.2);
                }
                if (IhellPhysics.overlap(player, h)) {
                    callbacks.onDeath("Zapped by a rogue Android Bot!");
                }
            }
        }

        for (let i = fallingScrap.length - 1; i >= 0; i--) {
            const s = fallingScrap[i];
            s.y += s.vy * dt;
            s.rot += s.vrot * dt;
            if (IhellPhysics.overlap(player, s)) {
                fallingScrap.splice(i, 1);
                callbacks.onDeath("Crushed by falling e-waste scrap!");
                continue;
            }
            if (s.y > s.maxY) fallingScrap.splice(i, 1);
        }

        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            if (Math.abs(it.y - player.y) > 700) continue;

            if (it.type === "iphone") {
                if (IhellStorage.hasPhone(it.name)) continue;
                if (IhellPhysics.overlap(player, it)) {
                    IhellStorage.collectPhone(it.name);
                    IhellAudio.phoneGet();
                    callbacks.onCollectPhone(it.name);
                }
            } else if (it.type === "fake_iphone") {
                if (!it.triggered && IhellPhysics.overlap(player, it)) {
                    it.triggered = true;
                    IhellAudio.troll();
                    callbacks.onTrap("DECOY iPHONE! That was a painted cardboard box!");
                    if (it.knockbackY) player.vy = it.knockbackY;
                    if (it.knockbackX) player.vx = it.knockbackX;
                }
            } else if (it.type === "checkpoint") {
                if (IhellPhysics.overlap(player, it)) {
                    if(it.troll) {
                        it.triggered = true;
                        IhellAudio.troll();
                        callbacks.onTrap("TROLL CHECKPOINT! It launched you off the ledge!");
                        player.vy = -12;
                        player.vx = it.launchVx || -7;
                    }
                } else {
                    const cp = save.checkpoint;
                    if (Math.abs(cp.x - it.x) > 10 || Math.abs(cp.y - it.y) > 10) {
                        IhellStorage.setCheckpoint(it.x, it.y - 20);
                        IhellAudio.checkpoint();
                        callbacks.onToast("Checkpoint Saved!");
                    }
                }
            } else if (it.type === "switch") {
                if (!save.activatedSwitches.includes(it.switchId) && IhellPhysics.overlap(player, it)) {
                    IhellStorage.recordSwitch(it.switchId);
                    IhellAudio.switchClick();
                    callbacks.onToast(it.message || "Secret Switch Activated! A bridge materialized!");
                }
            }
        }

        for(let i = 0; i < allTriggers.length; i++) {
            const tr = allTriggers[i];
            if (tr.cooldown > 0) {
                tr.cooldown -= dt;
                continue;
            }
            if (IhellPhysics.overlap(player, tr)) {
                if (tr.type === "teleporter") {
                    player.x = tr.destX;
                    player.y = tr.destY;
                    player.vx = 0;
                    player.vy = 0;
                    tr.cooldown = 45;
                    IhellAudio.teleport();
                    if (tr.secretId && IhellStorage.recordSecret(tr.secretId)) {
                        callbacks.onToast(tr.message || "Secret Passage Discovered!");
                    } else if (tr.isTroll) {
                        callbacks.onTrap(tr.message || "Troll Teleporter! Sent you back down!");
                    } else if (tr.message) {
                        callbacks.onToast(tr.message);
                    }
                }
            }
        }
        return nearbyPlatforms;
    }

    function draw(ctx, clock, camX, camY, viewW, viewH, nearbyPlatforms, player) {
        const save = IhellStorage.getData();
        for (let i = 0; i < allTriggers.length; i++) {
            const tr = allTriggers[i];
            if (tr.y + tr.h < camY - 120 || tr.y > camY + viewH + 120) continue;
            if (tr.type === "reverse_controls" || tr.type === "gravity_flip") {
                ctx.save();
                ctx.fillStyle = tr.type === "gravity_flip" ? "rgba(137, 87, 229, 0.14)" : "rgba(218, 54, 51, 0.14)";
                ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
                ctx.strokeStyle = tr.type === "gravity_flip" ? "rgba(188, 140, 255, 0.45)" : "rgba(255, 123, 114, 0.45)";
                ctx.setLineDash([8, 6]);
                ctx.strokeRect(tr.x, tr.y, tr.w, tr.h);
                ctx.restore();
            } else if (tr.type === "teleporter" && !tr.hidden) {
                ctx.save();
                const pulse = 0.5 + Math.sin(clock * 0.12) * 0.3;
                ctx.fillStyle = tr.isTroll ? `rgba(218, 54, 51, ${pulse})` : `rgba(56, 139, 253, ${pulse})`;
                ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
                ctx.strokeStyle = "#ffffff";
                ctx.strokeRect(tr.x, tr.y, tr.w, tr.h);
                ctx.restore();
            }
        }

        for (let i = 0; i < allSigns.length; i++) {
            const sg = allSigns[i];
            if (sg.y + 60 < camY || sg.y - 60 > camY + viewH) continue;
            ctx.save();
            ctx.fillStyle = "#4d2c20";
            ctx.fillRect(sg.x + 14, sg.y + 24, 6, 26);
            ctx.fillStyle = "#2b1610";
            ctx.fillRect(sg.x, sg.y, 34, 24);
            ctx.strokeStyle = "#f2cc60";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(sg.x, sg.y, 34, 24);
            ctx.fillStyle = "#f2cc60";
            ctx.font = "bold 12px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("!", sg.x + 17, sg.y + 16);

            if (Math.hypot(player.x - sg.x, player.y - sg.y) < 95) {
                const boxW = Math.max(170, sg.text.length * 7.2);
                ctx.fillStyle = "rgba(16, 7, 10, 0.94)";
                ctx.fillRect(sg.x + 17 - boxW / 2, sg.y - 38, boxW, 28);
                ctx.strokeStyle = "#f2cc60";ctx.strokeRect(sg.x + 17 - boxW / 2, sg.y - 38, boxW, 28);
                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 12px sans-serif";
                ctx.fillText(sg.text, sg.x + 17, sg.y - 20);
            }
            ctx.restore();
        }
        for (let i = 0; i < nearbyPlatforms.length; i++) {
            IhellEntities.drawPlatform(ctx, nearbyPlatforms[i], clock);
        }

        for (let i = 0; i < allHazards.length; i++) {
            const h = allHazards[i];
            if (h.y + 100 < camY || h.y - 100 > camY + viewH) continue;
            if (h.type === "patrol_bot") {
                const spr = IhellEntities.SPRITES.androidbot;
                if (spr && spr.complete) ctx.drawImage(spr, h.x, h.y, h.w, h.h);
            } else if (h.type === "scrap_spawner") {
                ctx.fillStyle = "#3d141a";
                ctx.fillRect(h.x - 24, h.y - 8, 48, 12);
            }
        }

        for (let i = 0; i < fallingScrap.length; i++) {
            const s = fallingScrap[i];
            const spr = IhellEntities.SPRITES[s.sprite];
            ctx.save();
            ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
            ctx.rotate(s.rot);
            if (spr && spr.complete) ctx.drawImage(spr, -s.w / 2, -s.h / 2, s.w, s.h);
            ctx.restore();
        }
        for (let i = 0; i < allItems.length; i++) {
            const it = allItems[i];
            if (it.y + 100 < camY || it.y - 100 > camY + viewH) continue;

            if (it.type === "iphone" || it.type === "fake_iphone") {
                if (it.type === "iphone" && IhellStorage.hasPhone(it.name)) continue;
                if (it.type === "fake_iphone" && it.triggered) continue;

                const bob = Math.sin(clock * 0.1) * 6;
                const img = IhellEntities.PHONE_IMGS[it.name];
                ctx.save();
                const glow = ctx.createRadialGradient(it.x + it.w / 2, it.y + it.h / 2 + bob, 4, it.x + it.w / 2, it.y + it.h / 2 + bob, 36);
                glow.addColorStop(0, "rgba(255, 215, 0, 0.7)");
                glow.addColorStop(1, "rgba(255, 215, 0, 0)");
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(it.x + it.w / 2, it.y + it.h / 2 + bob, 36, 0, Math.PI * 2);
                ctx.fill();

                if (img && img.complete) {
                    ctx.drawImage(img, it.x, it.y + bob, it.w, it.h);
                }
                ctx.restore();
            } else if (it.type === "checkpoint") {
                const isCurrent = Math.abs(save.checkpoint.x - it.x) < 12 && Math.abs(save.checkpoint.y - (it.y - 20)) < 12;
                ctx.save();
                ctx.fillStyle = "#8b949e";
                ctx.fillRect(it.x + 12, it.y, 4, it.h);
                ctx.fillStyle = isCurrent ? "#3fb950" : "#da3633";
                ctx.beginPath();
                ctx.moveTo(it.x + 16, it.y + 2);
                ctx.lineTo(it.x + 38, it.y + 11);
                ctx.lineTo(it.x + 16, it.y + 20);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            } else if (it.type === "switch") {
                const active = save.activatedSwitches.includes(it.switchId);
                ctx.save();
                ctx.fillStyle = active ? "#3fb950" : "#f2cc60";
                ctx.fillRect(it.x, it.y, it.w, it.h);
                ctx.strokeStyle = "#ffffff";
                ctx.strokeRect(it.x, it.y, it.w, it.h);
                ctx.restore();
            }
        }
    }

    return {
        registerZone,
        getZoneAt,
        update,
        draw
    };
})();