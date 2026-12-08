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
                
            }
        }
    }
})