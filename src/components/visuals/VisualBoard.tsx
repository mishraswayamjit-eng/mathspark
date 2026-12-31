'use client';

import { useState } from 'react';
import type { VisualSpec } from '@/lib/visuals/spec';
import { VISUAL_LIBRARY, visualsByFamily, type WhiteboardStarter } from '@/lib/visuals/topicMap';
import { FractionVisual, NumberLineVisual, PlaceValueVisual, ArrayVisual, BarModelVisual } from './NumberVisuals';
import { BalanceVisual, RectangleVisual, AngleVisual, PercentGridVisual, ContainerVisual } from './ShapeVisuals';
import { PolygonVisual, TilingVisual, TriangleVisual, RightTriangleVisual, CircleVisual, BarChartVisual } from './GeometryVisuals';
import { ClockVisual, CalendarVisual, MoneyVisual, JourneyVisual, UnitLadderVisual, ProfitLossVisual, SimpleInterestVisual } from './MeasureVisuals';
import {
  MixedNumberVisual, FractionSetVisual, FactorTreeVisual, VennVisual, HundredChartVisual, PlaceChartVisual,
  FigurateVisual, AreaModelVisual, CountersVisual, MagicSquareVisual, PictographVisual,
} from './NumberToolVisuals';
import { SymmetryVisual, CuboidVisual, CoordinateGridVisual, QuadrilateralVisual, ParallelLinesVisual } from './SpaceVisuals';
import SketchPad from './SketchPad';
import Icon, { type IconName } from '@/components/ui/Icon';

/** The drawn icon for each picture in the library (the library's own emoji stay in its data). */
const VISUAL_ICON: Readonly<Record<VisualSpec['type'], IconName>> = {
  fraction: 'fractions', numberLine: 'measure', placeValue: 'place-value', array: 'multiply-divide',
  barModel: 'algebra', balance: 'equations', rectangle: 'area', angle: 'angles', percentGrid: 'percentage',
  container: 'measure', polygon: 'geometry', tiling: 'geometry', triangle: 'triangles', rightTriangle: 'triangles',
  circle: 'circle', barChart: 'data', clock: 'clock', calendar: 'calendar', money: 'profit-loss', journey: 'speed',
  unitLadder: 'measure', profitLoss: 'profit-loss', simpleInterest: 'interest', mixedNumber: 'fractions',
  fractionSet: 'fractions', factorTree: 'factors', venn: 'hcf-lcm', hundredChart: 'counting', placeChart: 'place-value',
  figurate: 'squares', areaModel: 'multiply-divide', counters: 'counting', magicSquare: 'puzzle', pictograph: 'data',
  symmetry: 'geometry', cuboid: 'cube', coordinateGrid: 'target', quadrilateral: 'quadrilaterals', parallelLines: 'angles',
};

function renderVisual(spec: VisualSpec) {
  switch (spec.type) {
    case 'fraction':    return <FractionVisual spec={spec} />;
    case 'numberLine':  return <NumberLineVisual spec={spec} />;
    case 'placeValue':  return <PlaceValueVisual spec={spec} />;
    case 'array':       return <ArrayVisual spec={spec} />;
    case 'barModel':    return <BarModelVisual spec={spec} />;
    case 'balance':     return <BalanceVisual spec={spec} />;
    case 'rectangle':   return <RectangleVisual spec={spec} />;
    case 'angle':       return <AngleVisual spec={spec} />;
    case 'percentGrid': return <PercentGridVisual spec={spec} />;
    case 'container':   return <ContainerVisual spec={spec} />;
    case 'polygon':     return <PolygonVisual spec={spec} />;
    case 'tiling':      return <TilingVisual spec={spec} />;
    case 'triangle':    return <TriangleVisual spec={spec} />;
    case 'rightTriangle': return <RightTriangleVisual spec={spec} />;
    case 'circle':      return <CircleVisual spec={spec} />;
    case 'barChart':    return <BarChartVisual spec={spec} />;
    case 'clock':          return <ClockVisual spec={spec} />;
    case 'calendar':       return <CalendarVisual spec={spec} />;
    case 'money':          return <MoneyVisual spec={spec} />;
    case 'journey':        return <JourneyVisual spec={spec} />;
    case 'unitLadder':     return <UnitLadderVisual spec={spec} />;
    case 'profitLoss':     return <ProfitLossVisual spec={spec} />;
    case 'simpleInterest': return <SimpleInterestVisual spec={spec} />;
    case 'mixedNumber':    return <MixedNumberVisual spec={spec} />;
    case 'fractionSet':    return <FractionSetVisual spec={spec} />;
    case 'factorTree':     return <FactorTreeVisual spec={spec} />;
    case 'venn':           return <VennVisual spec={spec} />;
    case 'hundredChart':   return <HundredChartVisual spec={spec} />;
    case 'placeChart':     return <PlaceChartVisual spec={spec} />;
    case 'figurate':       return <FigurateVisual spec={spec} />;
    case 'areaModel':      return <AreaModelVisual spec={spec} />;
    case 'counters':       return <CountersVisual spec={spec} />;
    case 'magicSquare':    return <MagicSquareVisual spec={spec} />;
    case 'pictograph':     return <PictographVisual spec={spec} />;
    case 'symmetry':       return <SymmetryVisual spec={spec} />;
    case 'cuboid':         return <CuboidVisual spec={spec} />;
    case 'coordinateGrid': return <CoordinateGridVisual spec={spec} />;
    case 'quadrilateral':  return <QuadrilateralVisual spec={spec} />;
    case 'parallelLines':  return <ParallelLinesVisual spec={spec} />;
    default:            return null;
  }
}

/**
 * One interactive visual from Sparky's library, with its heading.
 * The caller supplies the surrounding card. A change of spec remounts the
 * visual, so each new picture starts from the numbers Sparky gave.
 */
export default function VisualBoard({ spec }: { spec: VisualSpec }) {
  const info = VISUAL_LIBRARY[spec.type];
  return (
    <div>
      <div className="mb-4">
        <p className="font-display text-heading text-ink">{spec.title ?? info.name}</p>
        <p className="text-label text-ink-muted mt-0.5">{info.blurb}</p>
      </div>
      <div key={JSON.stringify(spec)} className="animate-fade-in">{renderVisual(spec)}</div>
    </div>
  );
}

interface WhiteboardPanelProps {
  /** The visual to show, or null for the empty state. */
  visual: VisualSpec | null;
  /** Suggestions shown while the board is empty. */
  starters: WhiteboardStarter[];
  onStarter: (prompt: string) => void;
  /** Receives the child's sketch as an image, ready to send to Sparky. */
  onSketch: (file: File) => void;
  disabled?: boolean;
}

/** The whiteboard beside the conversation on wide screens. */
export function WhiteboardPanel({ visual, starters, onStarter, onSketch, disabled }: WhiteboardPanelProps) {
  const [pencil, setPencil] = useState(false);

  return (
    <div className="h-full flex flex-col bg-card border-outline border-line rounded-card shadow-card overflow-hidden">
      {/* A quiet title row: the board itself is the focus. */}
      <div className="px-5 py-3 flex items-center gap-3 flex-shrink-0 border-b-2 border-line">
        <p className="font-display text-title text-ink flex-1">Whiteboard</p>
        <button
          type="button"
          onClick={() => setPencil(!pencil)}
          aria-pressed={pencil}
          className={`min-h-[48px] px-4 rounded-control border-2 font-extrabold text-label flex items-center gap-2 transition-colors [--icon-fill:transparent] ${
            pencil ? 'bg-action border-[color:var(--fill-outline)] text-white' : 'bg-card border-line text-ink hover:border-line-strong'
          }`}
        >
          <Icon name="pencil-pad" size={22} />
          {pencil ? 'Pencil on' : 'Sketch'}
        </button>
      </div>

      <SketchPad active={pencil} resetKey={visual ? JSON.stringify(visual) : 'empty'} onSend={onSketch}>
        <div className="px-6 py-6 max-w-[460px] mx-auto">
          {visual ? (
            <VisualBoard spec={visual} />
          ) : pencil ? (
            <div className="min-h-[420px] flex flex-col items-center justify-center text-center gap-2">
              <p className="font-display text-heading text-ink">Sketch your thinking</p>
              <p className="text-label text-ink-muted max-w-[300px]">
                Draw with your finger, a stylus or the mouse, then tap Show Sparky.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="font-display text-display text-ink">Let&apos;s see the maths</p>
                <p className="text-label text-ink-muted mt-1.5">
                  When Sparky explains something, a picture you can play with appears here. Try one, or tap Sketch and draw your own.
                </p>
              </div>
              <div className="space-y-2.5">
                {starters.map((s) => {
                  const info = VISUAL_LIBRARY[s.kind];
                  return (
                    <button
                      key={s.kind}
                      type="button"
                      disabled={disabled}
                      onClick={() => onStarter(s.prompt)}
                      className="w-full text-left bg-card rounded-card border-2 border-line hover:border-line-strong p-3 flex items-center gap-3 min-h-[72px] transition-colors disabled:bg-soft disabled:hover:border-line"
                    >
                      <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-ink flex-shrink-0" aria-hidden="true">
                        <Icon name={VISUAL_ICON[s.kind]} size={28} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-display text-title text-ink">{info.name}</span>
                        <span className="block text-caption font-bold text-ink-muted">{s.prompt}</span>
                      </span>
                      <Icon name="chevron-right" size={22} className="text-ink-muted flex-shrink-0 [--icon-fill:transparent]" />
                    </button>
                  );
                })}
              </div>
              {/* The whole library, so no picture is hidden behind knowing what to ask for. */}
              <div>
                <p className="font-display text-title text-ink">All pictures</p>
                <p className="text-caption text-ink-muted mt-0.5">Tap one to try it. You can also just ask Sparky for any of them.</p>
                {visualsByFamily().map((group) => (
                <div key={group.family} className="mt-3">
                <p className="text-caption text-ink-muted">{group.family}</p>
                <div className="grid grid-cols-2 gap-2 mt-1.5">
                  {group.visuals.map((v) => (
                    <button
                      key={v.kind}
                      type="button"
                      disabled={disabled}
                      onClick={() => onStarter(v.try)}
                      title={v.blurb}
                      className="text-left bg-card rounded-tile border-2 border-line hover:border-line-strong px-2.5 min-h-[52px] flex items-center gap-2 text-ink transition-colors disabled:bg-soft disabled:hover:border-line"
                    >
                      <Icon name={VISUAL_ICON[v.kind]} size={24} className="flex-shrink-0" />
                      <span className="text-caption leading-tight font-extrabold text-ink">{v.name}</span>
                    </button>
                  ))}
                </div>
                </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </SketchPad>
    </div>
  );
}
