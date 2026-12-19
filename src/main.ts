import './styles/main.css';
import {
  BUSINESSES,
  CEOS,
  ENDING_MAP,
  ENDINGS,
  SECRET_PATHWAYS,
  SHOP_ITEMS,
  TOOLS,
} from './data/gameData';
import { INGREDIENTS, STAND_TEMPLATE_MAP } from './data/standData';
import { GameStateManager } from './core/GameStateManager';
import { audioEngine } from './core/AudioEngine';
import { WorldManager } from './world/WorldManager';
import { HUDManager, formatMoney } from './ui/HUDManager';
import { ModalManager } from './ui/ModalManager';
import { CookingModal } from './ui/CookingModal';
import { MobileControls } from './ui/MobileControls';
import { EndingPlayer } from './endings/EndingPlayer';
import type { BuildingId, Dimension, EndingId, StandStyle, ToolId, WorldInteractable } from './types/game';

function bootstrap(): void {
  const canvasContainer = document.getElementById('canvas-container');
  const hudRoot = document.getElementById('hud-root');
  const modalRoot = document.getElementById('modal-root');
  const endingRoot = document.getElementById('ending-root');

  if (!canvasContainer || !hudRoot || !modalRoot || !endingRoot) {
    throw new Error('Missing required DOM containers (#canvas-container, #hud-root, #modal-root, #ending-root).');
  }

  const game = new GameStateManager();
  audioEngine.setEnabled(game.getState().soundEnabled);

  const endingPlayer = new EndingPlayer(endingRoot);

  // Track last synced player visuals so we don't rebuild 3D tool/hat meshes every frame
  let lastTool: ToolId | null = null;
  let lastToolLevel = -1;
  let lastWealthTier = -1;

  const computeWealthTier = (lifetime: number): number => {
    if (lifetime >= 1_000_000_000) return 4;
    if (lifetime >= 1_000_000) return 3;
    if (lifetime >= 50_000) return 2;
    if (lifetime >= 2_500) return 1;
    return 0;
  };

  let hud!: HUDManager;
  let modals!: ModalManager;
  let cookingModal!: CookingModal;
  let world!: WorldManager;

  const isAnyModalOpen = () => modals.isOpen() || cookingModal.isOpen();
  const isTypingAnywhere = () => {
    const el = document.activeElement as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) {
      return true;
    }
    return modals.isTypingInInput();
  };

  const confirmStandPlacement = () => {
    const info = world.stands.getPlacementInfo();
    if (!info) return;
    const placed = game.placeStand(
      info.template.name,
      info.template.style,
      info.template.emoji,
      info.x,
      info.z,
      info.rotationY,
      info.template.cost,
      info.template.customBusinessId
    );
    if (!placed) {
      hud.showToast(
        '💸 Not Enough Cash!',
        `You need ${formatMoney(info.template.cost)} to build ${info.template.name}.`,
        '#f59e0b'
      );
      return;
    }
    world.stands.cancelPlacement();
    hud.setPlacementMode(false);
    audioEngine.playVictoryFanfare();
    hud.showToast(
      `${placed.emoji} ${placed.name} Opened!`,
      'Neighborhood customers are walking over right now! Walk up to them and press E to cook & serve!',
      '#22c55e'
    );
  };

  const cancelStandPlacement = () => {
    world.stands.cancelPlacement();
    hud.setPlacementMode(false);
  };

  const startStandPlacement = (name: string, style: StandStyle, emoji: string, customBusinessId?: string) => {
    const tpl = STAND_TEMPLATE_MAP[style];
    // Make the player's very first stand FREE so they can build & serve right away!
    const cost = game.getState().placedStands.length === 0 ? 0 : tpl.cost;
    if (game.getState().money < cost) {
      hud.showToast(
        '💸 Need More Cash!',
        `A ${tpl.defaultName} costs ${formatMoney(cost)} (you have ${formatMoney(game.getState().money)}).`,
        '#f59e0b'
      );
      return;
    }
    if (world.getDimension() !== 'overworld') {
      world.exitToOverworld();
    }
    modals.close();
    cookingModal.close();
    world.stands.startPlacement({ name, style, emoji, cost, customBusinessId });
    hud.setPlacementMode(true, `${emoji} ${name}`, {
      onRotateLeft: () => world.stands.rotatePreview(Math.PI / 6),
      onRotateRight: () => world.stands.rotatePreview(-Math.PI / 6),
      onConfirm: () => confirmStandPlacement(),
      onCancel: () => cancelStandPlacement(),
    });
    hud.showToast(
      `📍 Place ${name}!`,
      'Walk anywhere in the neighborhood or city, rotate with Q/R, and press E or Click to build!',
      '#38bdf8'
    );
  };

  const triggerEndingPlayback = (endingId: EndingId) => {
    const def = ENDING_MAP[endingId];
    audioEngine.playVictoryFanfare();
    audioEngine.playSkyDropWind(false);
    audioEngine.playBackroomsHum(false);
    modals.close();
    endingPlayer.play(endingId, def, () => {
      // Restore ambient hum if player is still in Backrooms
      if (world.getDimension() === 'backrooms') {
        audioEngine.playBackroomsHum(true);
      }
    });
  };

  // Wire GameStateManager notifications
  game.onToast((message, emoji) => {
    hud?.showToast(emoji ? `${emoji} Update` : '✨ Update', message);
  });

  game.onEndingUnlocked((def) => {
    hud?.showToast(
      `🏆 ENDING UNLOCKED: ${def.title}`,
      def.subtitle,
      def.badgeColor
    );
    // Automatically play major milestone / secret endings when first unlocked!
    if (!endingPlayer.isPlaying()) {
      triggerEndingPlayback(def.id);
    }
  });

  // Create 3D World
  world = new WorldManager(canvasContainer, {
    onDimensionChange: (dim: Dimension, buildingId?: BuildingId) => {
      audioEngine.playSkyDropWind(dim === 'skydrop');
      audioEngine.playBackroomsHum(dim === 'backrooms');
      if (dim === 'interior' && buildingId) {
        game.recordBuildingVisited(buildingId);
      }
    },
    onJumpPad: () => {
      audioEngine.playJump();
    },
    onWorldEdgeDrop: () => {
      game.discoverPathway('world_edge_drop');
      hud.showToast(
        '🪂 1,000m SKY DROP!',
        'You jumped off the Edge of the World! Brace for impact...',
        '#38bdf8'
      );
    },
    onEnterBackrooms: () => {
      audioEngine.playExplosion();
      hud.showToast(
        '🟨 WELCOME TO THE BACKROOMS',
        'Find the green EXIT door... or search for a glitched wall hiding a Secret Room!',
        '#eab308'
      );
    },
    onSyndicateAmbush: (_attackerName: string) => {
      if (isAnyModalOpen() || endingPlayer.isPlaying() || world.stands.isPlacing()) return;
      audioEngine.playAlarm();
      modals.openSyndicateAmbush();
    },
    onCanvasClick: () => {
      if (isAnyModalOpen() || endingPlayer.isPlaying()) return;
      if (world.stands.isPlacing()) {
        confirmStandPlacement();
        return;
      }
      performWork(1);
    },
  });

  const performWork = (bonusMult = 1): void => {
    world.triggerToolSwing();
    audioEngine.playClick();
    const { earned, combo } = game.performWorkClick(bonusMult);
    const color = combo >= 10 ? '#facc15' : '#4ade80';
    hud.spawnFloatingCash(`+${formatMoney(earned)}`, color);
  };

  const handleInteract = (item: WorldInteractable | null): void => {
    if (world.stands.isPlacing()) {
      confirmStandPlacement();
      return;
    }
    if (!item || isAnyModalOpen() || endingPlayer.isPlaying()) return;

    switch (item.type) {
      case 'serve_customer': {
        if (item.standId && item.orderId) {
          const stand = game.getState().placedStands.find((s) => s.id === item.standId);
          const order = world.stands.getOrderById(item.orderId);
          if (stand && order) {
            audioEngine.playEnterBuilding();
            cookingModal.openOrder(stand, order);
          }
        }
        break;
      }

      case 'stand_register':
      case 'stand_restock': {
        if (item.standId) {
          const stand = game.getState().placedStands.find((s) => s.id === item.standId);
          if (stand) {
            audioEngine.playEnterBuilding();
            cookingModal.openStandHub(stand);
          }
        }
        break;
      }

      case 'enter_building':
        if (item.buildingId) {
          audioEngine.playEnterBuilding();
          world.enterBuilding(item.buildingId);
        }
        break;

      case 'exit_building':
        audioEngine.playEnterBuilding();
        world.exitToOverworld();
        break;

      case 'work_spot':
        if (item.toolId) {
          game.selectTool(item.toolId);
        }
        performWork(2.5);
        break;

      case 'npc_shop':
        audioEngine.playEnterBuilding();
        modals.openShop('upgrade');
        break;

      case 'npc_manager':
        audioEngine.playEnterBuilding();
        modals.openBusinesses();
        break;

      case 'npc_registry':
        audioEngine.playEnterBuilding();
        modals.openBusinesses();
        break;

      case 'npc_ceo':
        if (item.ceoId) {
          audioEngine.playEnterBuilding();
          modals.openCEOPitch(item.ceoId);
        }
        break;

      case 'cash_crate': {
        world.markCrateCollected(item.id);
        audioEngine.playCash();
        const bonus = Math.max(500, Math.floor(game.getPassiveIncomePerSec() * 12 + game.getClickPower() * 25));
        game.grantCash(bonus, 'Golden Cash Crate');
        hud.spawnFloatingCash(`+${formatMoney(bonus)} CRATE!`, '#facc15');
        hud.showToast('🎁 Golden Crate Found!', `You grabbed ${formatMoney(bonus)}!`, '#facc15');
        break;
      }

      case 'backrooms_exit': {
        const reward = game.recordBackroomsEscape();
        audioEngine.playVictoryFanfare();
        world.exitToOverworld({ x: 0, y: 0, z: -4 });
        hud.showToast(
          '🚪 ESCAPED THE BACKROOMS!',
          `You made it back to Boomtown and earned a ${formatMoney(reward)} Explorer Bonus!`,
          '#22c55e'
        );
        break;
      }

      case 'golden_ticket': {
        game.discoverPathway('backrooms_secret_room');
        game.collectGoldenTicket();
        audioEngine.playSecretFound();
        // collectGoldenTicket unlocks 'willy_wonka_rocket', which fires onEndingUnlocked!
        // If already unlocked, replay it!
        if (!endingPlayer.isPlaying()) {
          triggerEndingPlayback('willy_wonka_rocket');
        }
        break;
      }

      case 'syndicate_core': {
        audioEngine.playExplosion();
        game.takeoverSyndicate();
        if (!endingPlayer.isPlaying()) {
          triggerEndingPlayback('shadow_syndicate');
        }
        break;
      }

      case 'secret_pathway':
        handleSecretPathway(item);
        break;
    }
  };

  const handleSecretPathway = (item: WorldInteractable): void => {
    const pathwayId = item.pathwayId;
    if (!pathwayId) return;

    const state = game.getState();

    if (pathwayId === 'syndicate_hq_gate') {
      game.discoverPathway('syndicate_hq_gate');
      audioEngine.playSecretFound();
      world.enterSyndicateHQ();
      hud.showToast(
        '🕶️ INFILTRATING SHADOW SYNDICATE HQ',
        'Dodge the laser hall and reach the Syndicate Mainframe Core!',
        '#ef4444'
      );
      return;
    }

    if (pathwayId === 'shed_trapdoor') {
      game.discoverPathway('shed_trapdoor');
      audioEngine.playSecretFound();
      const isNew = game.unlockEnding('mole_king');
      if (!isNew) triggerEndingPlayback('mole_king');
      return;
    }

    if (pathwayId === 'alley_glitch_portal') {
      game.discoverPathway('alley_glitch_portal');
      audioEngine.playSecretFound();
      const isNew = game.unlockEnding('time_traveler');
      if (!isNew) triggerEndingPlayback('time_traveler');
      return;
    }

    if (pathwayId === 'ufo_crop_circle') {
      game.discoverPathway('ufo_crop_circle');
      audioEngine.playSecretFound();
      const isNew = game.unlockEnding('alien_overlord');
      if (!isNew) triggerEndingPlayback('alien_overlord');
      return;
    }

    if (pathwayId === 'pirate_cove_dock') {
      game.discoverPathway('pirate_cove_dock');
      audioEngine.playSecretFound();
      const isNew = game.unlockEnding('pirate_treasure');
      if (!isNew) triggerEndingPlayback('pirate_treasure');
      return;
    }

    if (pathwayId === 'rooftop_jumppad_chain') {
      const newlyDiscovered = game.discoverPathway('rooftop_jumppad_chain');
      audioEngine.playSecretFound();
      const bonus = Math.max(25_000, Math.floor(game.getPassiveIncomePerSec() * 20));
      if (!newlyDiscovered) {
        game.grantCash(bonus, 'Skyline Trophy');
      }
      hud.showToast(
        '🏆 SKYLINE PARKOUR MASTER!',
        `You conquered the Rooftop Jump-Pad Chain! +${formatMoney(bonus)}`,
        '#38bdf8'
      );
      return;
    }

    if (pathwayId === 'kitchen_secret_vault') {
      const forkLvl = state.toolLevels.fork;
      const spoonLvl = state.toolLevels.spoon;
      const hasSpatula = game.hasItem('golden_spatula');
      if (hasSpatula || (forkLvl >= 3 && spoonLvl >= 3)) {
        game.discoverPathway('kitchen_secret_vault');
        audioEngine.playSecretFound();
        const isNew = game.unlockEnding('chef_supreme');
        if (!isNew) triggerEndingPlayback('chef_supreme');
      } else {
        hud.showToast(
          '🔒 Secret Kitchen Vault Locked!',
          'Upgrade your Fork & Spoon to Level 3 (or buy the Ancient Golden Spatula in the Secret Shop)!',
          '#f59e0b'
        );
      }
      return;
    }

    if (pathwayId === 'north_pole_chimney') {
      const hasSanta = game.hasItem('santa_sleigh') || game.hasItem('candy_cane_forge');
      if (hasSanta || state.money >= 50_000) {
        game.discoverPathway('north_pole_chimney');
        audioEngine.playSecretFound();
        const isNew = game.unlockEnding('santa_claus');
        if (!isNew) triggerEndingPlayback('santa_claus');
      } else {
        hud.showToast(
          '🎄 North Pole Chimney Locked!',
          "Buy Santa's Magic Sleigh in the Secret Shop (or bring $50K of holiday generosity)!",
          '#ef4444'
        );
      }
      return;
    }

    if (pathwayId === 'bank_heist_alley') {
      const hasRobberGear = game.hasItem('sneaky_crowbar') || game.hasItem('shadow_mask');
      if (hasRobberGear) {
        game.discoverPathway('bank_heist_alley');
        audioEngine.playSecretFound();
        const isNew = game.unlockEnding('robber');
        if (!isNew) triggerEndingPlayback('robber');
      } else {
        hud.showToast(
          '🥷 Midnight Bank Vault Locked!',
          'Buy the Sneaky Crowbar or Master Robber Mask in the Secret Shop first!',
          '#a855f7'
        );
      }
      return;
    }

    if (pathwayId === 'launchpad_console') {
      const hasRocketGear =
        game.hasItem('mars_keycard') ||
        game.hasItem('starship_blueprints') ||
        state.businessLevels.rocket >= 5;
      if (hasRocketGear) {
        game.discoverPathway('launchpad_console');
        audioEngine.playSecretFound();
        const isNew = game.unlockEnding('elon_musk');
        if (!isNew) triggerEndingPlayback('elon_musk');
      } else {
        hud.showToast(
          '🚀 Mars Command Console Locked!',
          'Grow Rocket & Rover Tech to Level 5 or buy the Mars Rover Keycard in the Secret Shop!',
          '#38bdf8'
        );
      }
    }
  };

  // HUD Manager (must render BEFORE MobileControls since renderShell clears hudRoot)
  let mobileControls!: MobileControls;
  hud = new HUDManager(hudRoot, TOOLS, {
    onSelectTool: (toolId) => {
      game.selectTool(toolId);
      audioEngine.playClick();
    },
    onWorkClick: () => {
      if (!modals.isOpen() && !endingPlayer.isPlaying()) {
        performWork(1);
      }
    },
    onInteractClick: () => handleInteract(world.getNearestInteractable()),
    onOpenBusinesses: () => {
      cookingModal.close();
      modals.openBusinesses();
    },
    onOpenShop: () => {
      cookingModal.close();
      modals.openShop('upgrade');
    },
    onOpenEndings: () => {
      cookingModal.close();
      modals.openEndings();
    },
    onOpenSettings: () => {
      cookingModal.close();
      modals.openSettings();
    },
    onOpenStandCreator: () => {
      modals.close();
      cookingModal.openStandCreator();
    },
    onToggleSound: () => {
      const next = !game.getState().soundEnabled;
      game.setSoundEnabled(next);
      audioEngine.setEnabled(next);
      hud.showToast(next ? '🔊 Sound On' : '🔇 Sound Muted', next ? 'Game audio enabled!' : 'Game audio muted.');
    },
    onTeleportShed: () => {
      audioEngine.playEnterBuilding();
      world.teleportToShed();
      hud.showToast('🏠 Back at the Shed!', 'Teleported home to your wooden shed.', '#38bdf8');
    },
    onToggleMobileControls: () => {
      mobileControls.toggle();
    },
    onEmpZap: () => {
      if (!game.hasItem('emp_zapper') && game.getDefensePower() <= 0) {
        hud.showToast('⚡ Need EMP Zapper!', 'Buy the EMP Zapper in the Shop -> Defense tab!', '#f59e0b');
        return;
      }
      audioEngine.playZap();
      const count = world.zapSyndicate();
      if (count > 0) {
        let totalBounty = 0;
        for (let i = 0; i < count; i++) {
          totalBounty += game.defeatSyndicateAgent();
        }
        hud.spawnFloatingCash(`⚡ ZAPPED ${count}! +${formatMoney(totalBounty)}`, '#38bdf8');
        hud.showToast('⚡ EMP BLAST!', `Stunned ${count} Shadow Syndicate unit(s) for +${formatMoney(totalBounty)}!`, '#38bdf8');
      } else {
        hud.showToast('⚡ EMP Pulse Fired!', 'No Syndicate agents within range right now.', '#38bdf8');
      }
    },
  });

  // Mobile Touch Controls (appended after HUDManager so it stays mounted in hudRoot)
  mobileControls = new MobileControls(hudRoot, {
    onInteract: () => handleInteract(world.getNearestInteractable()),
    onWork: () => {
      if (!modals.isOpen() && !endingPlayer.isPlaying()) {
        performWork(1);
      }
    },
  });

  // Modal Manager
  modals = new ModalManager(
    modalRoot,
    {
      tools: TOOLS,
      businesses: BUSINESSES,
      shopItems: SHOP_ITEMS,
      ceos: CEOS,
      endings: ENDINGS,
      pathways: SECRET_PATHWAYS,
    },
    {
      getState: () => game.getState(),
      getBusinessCost: (id) => game.getBusinessCost(id),
      getBusinessIncome: (id) => game.getBusinessIncome(id),
      getCustomBusinessUpgradeCost: (id) => {
        const biz = game.getState().customBusinesses.find((b) => b.id === id);
        return biz ? game.getCustomBusinessUpgradeCost(biz) : 0;
      },
      getToolUpgradeCost: (id) => game.getToolUpgradeCost(id),
      hasEmpItem: () => game.hasItem('emp_zapper') || game.getDefensePower() > 0,
      onBuyBusiness: (id) => {
        if (game.buyOrUpgradeBusiness(id)) {
          audioEngine.playUpgrade();
        }
      },
      onCreateCustomBusiness: (name, idea, emoji) => {
        const created = game.createCustomBusiness(name, idea, emoji);
        if (created) {
          audioEngine.playVictoryFanfare();
          hud.showToast(
            `${created.emoji} ${created.name} Founded!`,
            'Visit the CEO Office Tower to pitch your custom business for huge funding!',
            '#22c55e'
          );
        }
      },
      onUpgradeCustomBusiness: (id) => {
        if (game.upgradeCustomBusiness(id)) {
          audioEngine.playUpgrade();
        }
      },
      onUpgradeTool: (id) => {
        if (game.upgradeTool(id)) {
          audioEngine.playUpgrade();
        }
      },
      onBuyShopItem: (itemId) => {
        if (game.buyShopItem(itemId)) {
          audioEngine.playUpgrade();
        }
      },
      onPitchCEO: (ceoId, businessKey, style) => {
        const ceo = CEOS.find((c) => c.id === ceoId);
        const pitchIndex = ceo ? Math.max(0, ceo.pitches.findIndex((p) => p.style === style)) : 0;
        const result = game.pitchToCEO(ceoId, businessKey, pitchIndex);
        if (result.success) {
          audioEngine.playCash();
          hud.spawnFloatingCash(`+${formatMoney(result.payout)} VC DEAL!`, '#facc15');
        }
        return {
          success: result.success,
          funding: result.payout,
          response: result.message,
        };
      },
      onSyndicateChoice: (choice) => {
        if (choice === 'emp') {
          audioEngine.playZap();
          world.zapSyndicate();
          const bounty = game.defeatSyndicateAgent();
          return {
            outcome: `BOOM! Your EMP Zapper fried their gear and you seized a ${formatMoney(bounty)} Syndicate bounty!`,
            cashDelta: bounty,
            escaped: true,
          };
        }
        if (choice === 'dodge') {
          const defense = game.getDefensePower();
          const dodgeChance = Math.min(0.92, 0.58 + defense * 0.08);
          if (Math.random() < dodgeChance) {
            audioEngine.playJump();
            return {
              outcome: 'SLICK MOVES! You vaulted over a hover drone and vanished into Boomtown!',
              cashDelta: 0,
              escaped: true,
            };
          }
          const lost = game.applySyndicatePenalty();
          return {
            outcome: `Close call! They clipped your briefcase for ${formatMoney(lost)}, but you got away!`,
            cashDelta: -lost,
            escaped: false,
          };
        }
        // Bribe
        const hasBriefcase = game.hasItem('bribe_briefcase');
        const lost = hasBriefcase ? Math.floor(game.applySyndicatePenalty() * 0.35) : game.applySyndicatePenalty();
        audioEngine.playCash();
        return {
          outcome: hasBriefcase
            ? `Your Golden Bribe Briefcase charmed them for a tiny ${formatMoney(lost)} tip!`
            : `You tossed ${formatMoney(lost)} in shiny cash and slipped past their patrol!`,
          cashDelta: -lost,
          escaped: true,
        };
      },
      onReplayEnding: (endingId) => {
        triggerEndingPlayback(endingId);
      },
      onSaveGame: () => {
        game.save();
        audioEngine.playCash();
        hud.showToast('💾 Game Saved!', 'Progress saved to your browser.', '#22c55e');
      },
      onResetGame: () => {
        game.resetGame();
        world.teleportToShed();
        modals.close();
        hud.showToast('🔄 New Game Started!', 'Back to the wooden shed — let’s hit $1 Trillion!', '#38bdf8');
      },
    }
  );

  // Cooking & Stand Creator Modal (dedicated container so ModalManager never clears it)
  const cookingRoot = document.createElement('div');
  cookingRoot.id = 'cooking-modal-root';
  document.getElementById('game-root')?.appendChild(cookingRoot);

  cookingModal = new CookingModal(
    cookingRoot,
    {
      getState: () => game.getState(),
      getStandUpgradeCost: (standId) => {
        const s = game.getState().placedStands.find((st) => st.id === standId);
        return s ? game.getStandUpgradeCost(s) : 0;
      },
      getStandNextOrder: (standId) => {
        return world.stands.getActiveOrders().find((o) => o.standId === standId) ?? null;
      },
      onServeOrder: (standId, orderId, selectedIngredients) => {
        const order = world.stands.getOrderById(orderId);
        if (!order) {
          return { success: false, perfect: false, reward: 0, tip: 0, newRating: 3.5, message: 'Customer already left!' };
        }
        const patienceRatio = order.maxPatienceSec > 0 ? order.patienceSec / order.maxPatienceSec : 0.5;
        const res = game.completeCustomerOrder(
          standId,
          selectedIngredients,
          order.requiredIngredients,
          order.reward,
          patienceRatio
        );
        world.stands.markOrderServed(orderId);
        audioEngine.playCash();
        hud.spawnFloatingCash(`+${formatMoney(res.earned + res.tip)} ORDER!`, res.accuracy >= 0.99 ? '#facc15' : '#4ade80');
        return {
          success: true,
          perfect: res.accuracy >= 0.99,
          reward: res.earned,
          tip: res.tip,
          newRating: res.newRating,
          message: res.accuracy >= 0.99 ? 'Perfect Recipe! Huge Tip!' : 'Tasty Order Served!',
        };
      },
      onBuyIngredientPack: (ingredientId) => {
        const ok = game.buyIngredientPack(ingredientId);
        if (ok) audioEngine.playUpgrade();
        return ok;
      },
      onRestockAllForStand: (standId) => {
        const s = game.getState().placedStands.find((st) => st.id === standId);
        if (!s) return false;
        const res = game.buyMissingIngredientsForStand(s.style);
        if (res.boughtCount > 0) audioEngine.playUpgrade();
        return res.boughtCount > 0;
      },
      onCollectRegister: (standId) => {
        const cash = game.collectStandRegister(standId);
        if (cash > 0) {
          audioEngine.playCash();
          hud.spawnFloatingCash(`+${formatMoney(cash)} TIPS!`, '#facc15');
        }
        return cash;
      },
      onUpgradeStand: (standId) => {
        const ok = game.upgradeStand(standId);
        if (ok) audioEngine.playUpgrade();
        return ok;
      },
      onStartStandPlacement: (name, style, emoji) => {
        startStandPlacement(name, style, emoji);
      },
    },
    INGREDIENTS
  );

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (endingPlayer.isPlaying()) return;
    if (isTypingAnywhere()) return;

    if (e.code === 'Escape') {
      if (world.stands.isPlacing()) {
        cancelStandPlacement();
        return;
      }
      if (modals.isOpen()) modals.close();
      if (cookingModal.isOpen()) cookingModal.close();
      return;
    }

    if (isAnyModalOpen()) return;

    if (world.stands.isPlacing()) {
      if (e.code === 'KeyQ') {
        world.stands.rotatePreview(Math.PI / 12);
        return;
      }
      if (e.code === 'KeyR') {
        world.stands.rotatePreview(-Math.PI / 12);
        return;
      }
      if (e.code === 'KeyE' || e.code === 'Enter') {
        confirmStandPlacement();
        return;
      }
    }

    switch (e.code) {
      case 'KeyE':
        handleInteract(world.getNearestInteractable());
        break;
      case 'KeyG':
        cookingModal.openStandCreator();
        break;
      case 'KeyF':
        performWork(1);
        break;
      case 'Digit1':
        game.selectTool('shovel');
        audioEngine.playClick();
        break;
      case 'Digit2':
        game.selectTool('axe');
        audioEngine.playClick();
        break;
      case 'Digit3':
        game.selectTool('fork');
        audioEngine.playClick();
        break;
      case 'Digit4':
        game.selectTool('spoon');
        audioEngine.playClick();
        break;
      case 'KeyB':
        modals.openBusinesses();
        break;
      case 'KeyP':
        modals.openShop('upgrade');
        break;
      case 'KeyT':
        modals.openEndings();
        break;
    }
  });

  // Welcome toast on fresh start
  if (game.getState().totalClicks === 0 && game.getState().lifetimeEarnings === 0) {
    hud.showToast(
      '🏚️ Welcome to Shed to Trillionaire!',
      'Click / press F to swing your tools, walk into EVERY building with E, pitch to CEOs, and aim for $1 Trillion!',
      '#facc15'
    );
  }

  // Expose QA/testing interface on window for automated & live verification
  (window as unknown as Record<string, unknown>).__SHED_GAME__ = {
    game,
    world,
    hud,
    modals,
    cookingModal,
    endingPlayer,
    performWork,
    startStandPlacement,
    confirmStandPlacement,
    interact: () => handleInteract(world.getNearestInteractable()),
    playEnding: (id: EndingId) => triggerEndingPlayback(id),
  };

  // Main 60fps Game Loop
  let lastTime = performance.now();
  let lastJumpPressed = false;

  const loop = (now: number) => {
    requestAnimationFrame(loop);

    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    // Economy tick
    game.tick(dt);
    const state = game.getState();

    // Sync 3D character tool & headwear when changed
    const toolLvl = state.toolLevels[state.activeTool];
    const wealthTier = computeWealthTier(state.lifetimeEarnings);
    if (
      state.activeTool !== lastTool ||
      toolLvl !== lastToolLevel ||
      wealthTier !== lastWealthTier
    ) {
      lastTool = state.activeTool;
      lastToolLevel = toolLvl;
      lastWealthTier = wealthTier;
      world.syncPlayerVisuals(state.activeTool, toolLvl, state.lifetimeEarnings);
    }

    // Feed mobile touch controls into PlayerController
    const mobileInput = mobileControls.getInput();
    world.player.setMoveInput(mobileInput.moveX, mobileInput.moveZ);
    world.player.setSprinting(mobileInput.sprint);
    if (mobileInput.jump && !lastJumpPressed) {
      world.player.triggerJump();
      audioEngine.playJump();
    }
    lastJumpPressed = mobileInput.jump;

    const paused = isAnyModalOpen() || endingPlayer.isPlaying();

    // Update 3D world & render
    world.update(dt, state, game.getMoveSpeedMultiplier(), paused);

    // Update HUD
    hud.update(
      state,
      world.getNearestInteractable(),
      world.getDimension(),
      world.getSkyDropAltitude(),
      world.getMinimapData(state),
      game.getPassiveIncomePerSec(),
      game.hasItem('emp_zapper') || game.getDefensePower() > 0
    );
  };

  requestAnimationFrame(loop);
}

bootstrap();
