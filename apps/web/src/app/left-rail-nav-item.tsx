import type { LucideIcon } from 'lucide-react';
import ornamentalFrame from '../assets/ornamental-nav-frame.svg';

type LeftRailNavItemProps = {
  label: string;
  icon: LucideIcon;
  isActive: boolean;
  onClick: () => void;
};

export const LeftRailNavItem = ({ label, icon: Icon, isActive, onClick }: LeftRailNavItemProps) => {
  return (
    <button type="button" className={isActive ? 'is-active' : ''} onClick={onClick}>
      {isActive ? (
        <span className="left-rail__active-frame" aria-hidden>
          <img src={ornamentalFrame} alt="" />
        </span>
      ) : null}
      <Icon size={20} strokeWidth={1.8} aria-hidden />
      <span className="left-rail__label">{label}</span>
    </button>
  );
};
