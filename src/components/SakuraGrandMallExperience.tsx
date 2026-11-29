import { useCallback, useMemo, useState } from 'react';
import type {
  AccessoriesState,
  BodyType,
  FaceExpression,
  HairStyle,
  OutfitRecord,
} from '../types/rig';
import type { GraphicsSettings } from '../types/graphics';
import type { MallDepartmentId } from '../types/mall';
import type { MallInteractable } from '../three/mallWorld';
import { useMallSession } from '../hooks/useMallSession';
import {
  MallViewport,
  type MallCommandBridge,
  type MallHudSnapshot,
} from './MallViewport';
import { MallHud } from './MallHud';
import { MallShoppingModal } from './MallShoppingModal';
import { MallCashierModal } from './MallCashierModal';
import { MallLearningModal } from './MallLearningModal';
import { MobileControls } from './MobileControls';

interface SakuraGrandMallExperienceProps {
  playerId: string;
  displayName: string;
  outfit: OutfitRecord;
  bodyType: BodyType;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  face: FaceExpression;
  shirtSrc: string | null;
  pantsSrc: string | null;
  accessories: AccessoriesState;
  hairPhysics: boolean;
  graphics: GraphicsSettings;
  onExitMall: () => void;
  onShowToast: (msg: string) => void;
  onGrantWalletRewards: (gold: number, eventTokens: number, shards: number, reason: string) => void;
}

const INITIAL_MALL_HUD: MallHudSnapshot = {
  floor: 0,
  zoneEn: 'Sakura Fountain Atrium',
  zoneHi: 'सेंट्रल एट्रियम',
  perspective: 'tpp',
  nearbyInteractable: null,
  playerX: 0,
  playerY: 0,
  playerZ: 44,
  playerYaw: Math.PI,
  onlineShoppers: 1,
  toastMessage: null,
};

export function SakuraGrandMallExperience({
  playerId,
  displayName,
  outfit,
  bodyType,
  skinColor,
  hairStyle,
  hairColor,
  face,
  shirtSrc,
  pantsSrc,
  accessories,
  hairPhysics,
  graphics,
  onExitMall,
  onShowToast,
  onGrantWalletRewards,
}: SakuraGrandMallExperienceProps) {
  const mall = useMallSession(onGrantWalletRewards);
  const [hud, setHud] = useState<MallHudSnapshot>(INITIAL_MALL_HUD);
  const [bridge, setBridge] = useState<MallCommandBridge | null>(null);
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [shoppingDept, setShoppingDept] = useState<MallDepartmentId | 'all'>('all');
  const [cashierOpen, setCashierOpen] = useState(false);
  const [learningOpen, setLearningOpen] = useState(false);
  const [liftPickerOpen, setLiftPickerOpen] = useState(false);

  const modalOpen = shoppingOpen || cashierOpen || learningOpen || liftPickerOpen;

  const activeActivity = useMemo<'browsing' | 'shopping' | 'cashier' | 'learning'>(() => {
    if (cashierOpen) return 'cashier';
    if (learningOpen) return 'learning';
    if (shoppingOpen) return 'shopping';
    return 'browsing';
  }, [cashierOpen, learningOpen, shoppingOpen]);

  const handleInteract = useCallback(
    (target: MallInteractable) => {
      switch (target.kind) {
        case 'item_shelf':
          if (target.item) {
            mall.addToTrolley(target.item.id, 1);
            onShowToast(
              `Added ${target.item.emoji} ${target.item.nameEn} (₹${target.item.price}) to Trolley!`,
            );
          }
          break;
        case 'checkout':
          setShoppingDept('all');
          setShoppingOpen(true);
          break;
        case 'cashier_job':
          setCashierOpen(true);
          break;
        case 'learning_kiosk':
          setLearningOpen(true);
          break;
        case 'lift':
          setLiftPickerOpen(true);
          break;
        case 'directory':
          setShoppingDept('all');
          setShoppingOpen(true);
          break;
        case 'atm_refill':
          void mall.refillPracticeWallet().then((ok) => {
            if (ok) {
              onShowToast('Practice ATM: +₹1,000 Cash & +₹2,000 UPI/Card added!');
            }
          });
          break;
      }
    },
    [mall, onShowToast],
  );

  return (
    <div className="fixed inset-0 bg-slate-950 overflow-hidden">
      <MallViewport
        catalog={mall.catalog}
        playerId={playerId}
        displayName={displayName}
        outfit={outfit}
        bodyType={bodyType}
        skinColor={skinColor}
        hairStyle={hairStyle}
        hairColor={hairColor}
        face={face}
        shirtSrc={shirtSrc}
        pantsSrc={pantsSrc}
        accessories={accessories}
        hairPhysics={hairPhysics}
        graphics={graphics}
        activeActivity={activeActivity}
        modalOpen={modalOpen}
        onHudUpdate={setHud}
        onBridgeReady={setBridge}
        onInteract={handleInteract}
      />

      <MallHud
        hud={hud}
        bridge={bridge}
        profile={mall.profile}
        trolleyCount={mall.trolleyCount}
        onExitMall={onExitMall}
        onOpenShopping={() => {
          setShoppingDept('all');
          setShoppingOpen(true);
        }}
        onOpenCashier={() => setCashierOpen(true)}
        onOpenLearning={() => setLearningOpen(true)}
        liftPickerOpen={liftPickerOpen}
        onCloseLiftPicker={() => setLiftPickerOpen(false)}
      />

      {!modalOpen && (
        <MobileControls
          onJump={() => bridge?.triggerJump()}
          onToggleCamera={() => bridge?.togglePerspective()}
          onSelectAnimation={() => {}}
          onStopAnimation={() => {}}
          cameraMode={hud.perspective}
          inPvpZone={false}
          allowEmotes={false}
          minimalMode={true}
          showLayoutEditor={false}
        />
      )}

      <MallShoppingModal
        open={shoppingOpen}
        onClose={() => setShoppingOpen(false)}
        catalog={mall.catalog}
        trolley={mall.trolley}
        profile={mall.profile}
        activeChallengeId={mall.activeChallengeId}
        onSelectChallenge={mall.setActiveChallengeId}
        onAddToTrolley={mall.addToTrolley}
        onRemoveFromTrolley={mall.removeFromTrolley}
        onClearTrolley={mall.clearTrolley}
        onCheckout={mall.checkout}
        onRefillPractice={mall.refillPracticeWallet}
        busy={mall.busy}
        initialDepartment={shoppingDept}
      />

      <MallCashierModal
        open={cashierOpen}
        onClose={() => setCashierOpen(false)}
        profile={mall.profile}
        activeShift={mall.activeShift}
        busy={mall.busy}
        onStartShift={mall.startCashierShift}
        onServeOrder={mall.serveCashierOrder}
      />

      <MallLearningModal
        open={learningOpen}
        onClose={() => setLearningOpen(false)}
        profile={mall.profile}
        catalog={mall.catalog}
        busy={mall.busy}
        onSubmitQuest={mall.submitQuest}
      />
    </div>
  );
}
