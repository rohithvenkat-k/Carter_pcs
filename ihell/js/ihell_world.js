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

    function getNearbyPlpatforms(camX, camY, viewW, viewH) {
        const pad = 280;
        return allPlatforms.filter(p =>
            p.x + p.w >= camX - pad &&
            p.x <= camX + viewW + pad &&
            p.y + p.h >= camY - pad &&
            p.y <= camY + viewH + pad
        );
    }

    
})