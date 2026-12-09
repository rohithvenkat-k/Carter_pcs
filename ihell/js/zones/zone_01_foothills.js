IhellWorld.registerZone({
    id: "zone_01",
    name: "ZONE 1: E-WASTE FOOTHILLS",
    bottomY: 1120,
    topY: -220,
    platforms: [
        { x: -120, y: 1000, w: 1850, h: 120, kind: "solid" },
        { x: -120, y: -220, w: 80, h: 1340, kind: "solid" },
        { x: 1650, y: -220, w: 80, h: 1340, kind: "solid" },

        { x: 340, y: 925, w: 150, h: 36, kind: "solid", sprite: "rtx1080ti" },
        { x: 560, y: 855, w: 150, h: 36, kind: "solid", sprite: "rtx2090" },
        { x: 790, y: 785, w: 150, h: 36, kind: "collapse", sprite: "rtx3090" },
        { x: 1030, y: 725, w: 170, h: 36, kind: "solid", sprite: "rtx4090" },

        { x: 1270, y: 725, w: 130, h: 32, kind: "fake", sprite: "rtx5090" },
        { x: 1450, y: 725, w: 160, h: 36, kind: "solid" },

        { x: 1310, y: 880, w: 40, h: 120, kind: "fake_wall" },
        { x: 1350, y: 880, w: 300, h: 24, kind: "solid" },

        { x: 770, y: 635, w: 170, h: 28, kind: "conveyor", speed: -2.4 },
        { x: 510, y: 565, w: 160, h: 34, kind: "moving", moveAxis: "x", moveRange: 75, moveSpeed: 0.035, sprite: "rtx2090" },
        { x: 250, y: 495, w: 165, h: 28, kind: "slippery" },
        { x: 50, y: 415, w: 150, h: 32, kind: "solid" },

        { x: 280, y: 345, w: 140, h: 26, kind: "disappear", phase: 0 },
        { x: 490, y: 280, w: 140, h: 26, kind: "disappear", phase: 2.4 },
        { x: 700, y: 225, w: 220, h: 34, kind: "solid" },

        { x: 980, y: 225, w: 210, h: 26, kind: "switch_bridge", switchId: "z1_bridge" },
        { x: 1240, y: 225, w: 260, h: 36, kind: "solid" },

        { x: 1050, y: 120, w: 140, h: 32, kind: "collapse", sprite: "rtx4090" },
        { x: 820, y: 45, w: 150, h: 34, kind: "solid", sprite: "rtx5090" },
        { x: 560, y: -35, w: 200, h: 34, kind: "solid" }
    ],

    signs: [
        { x: 240, y: 950, text: "A/D or Arrows: Move • Space/W: Jump • [I]: 18-Phone Bag" },
        { x: 1170, y: 675, text: "FREE iPHONE 1 AHEAD → TOTALLY SAFE SHORTCUT!" },
        { x: 1245, y: 950, text: "Nothing behind this scrap wall. Keep walking." },
        { x: 730, y: 175, text: "Save your progress at the friendly flag ahead!" }
    ],

    items: [
        { type: "fake_iphone", name: "iPhone 1", x: 1510, y: 660, w: 32, h: 52, knockbackY: -9, knockbackX: -6 },
        { type: "iphone", name: "iPhone 1", x: 1560, y: 936, w: 32, h: 52 },

        { type: "checkpoint", x: 1060, y: 681, w: 36, h: 44, troll: false },
        { type: "checkpoint", x: 855, y: 181, w: 36, h: 44, troll: true, launchVx: -8.5 },

        { type: "switch", switchId: "z1_bridge", x: 85, y: 387, w: 28, h: 28, message: "Switch Triggered! Energy bridge extended at 225m!" },

        { type: "iphone", name: "iPhone 2", x: 644, y: -98, w: 32, h: 52 },
        { type: "checkpoint", x: 580, y: -79, w: 36, h: 44, troll: false }
    ],
    hazards: [
        { type: "patrol_bot", x: 520, y: 952, w: 42, h: 48, minX: 430, maxX: 740, vx: 2.3 },
        { type: "scrap_spawner", x: 640, y: 310, interval: 115, fallSpeed: 4.2, spread: 90, sprite: "ddr3", maxY: 980 }
    ],

    triggers: [
        { type: "reverse_controls", x: 1250, y: 135, w: 240, h: 90 }
    ]
});