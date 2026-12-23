import {
  BatteryCharging,
  Cable,
  Camera,
  Compass,
  Cpu,
  Gauge,
  Lightbulb,
  Radar,
  Radio,
  Ship,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

const ICON_MATCHERS: Array<[RegExp, LucideIcon]> = [
  [/underwater vehicle|rov|auv|vehicle|sub/i, Ship],
  [/camera|video|optic/i, Camera],
  [/sonar|echo|acoustic/i, Radar],
  [/battery|power|energy/i, BatteryCharging],
  [/thruster|propulsion|motor/i, Compass],
  [/depth|sensor|pressure|ctd/i, Gauge],
  [/controller|surface|console|control/i, Cpu],
  [/light|led|lamp/i, Lightbulb],
  [/tether|cable|winch|tms/i, Cable],
  [/comm|radio|modem|telemetry/i, Radio],
];

export function EquipmentIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: string;
  className?: string;
}) {
  const match = ICON_MATCHERS.find(([regex]) => regex.test(type));
  const Icon = match ? match[1] : Wrench;
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-subtle text-primary">
      <Icon className={className} aria-hidden="true" strokeWidth={1.8} />
    </span>
  );
}
