import { ChevronDown } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import styles from "./Select.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  /** Current selected value. */
  value: string;
  /** Called when the user picks a new option. */
  onChange: (value: string) => void;
  /** List of options to display. */
  options: SelectOption[];
  /** Accessible label (visually hidden). */
  "aria-label"?: string;
  /** HTML id for label association. */
  id?: string;
  /** Additional CSS class. */
  className?: string;
  /** Expand the control to fill its container. */
  fullWidth?: boolean;
  /** Prevent changing the selected value. */
  disabled?: boolean;
  /** Render the menu outside overflowing ancestors. */
  portalMenu?: boolean;
  /** Use input-like styling instead of the default pill shape. */
  variant?: "default" | "field";
  /** Aria-invalid for form validation. */
  "aria-invalid"?: boolean;
  /** Aria-describedby for error messages. */
  "aria-describedby"?: string;
}

/**
 * A rounded, pill-shaped dropdown that replaces the native <select> element.
 * Matches the nurturing aesthetic of the website with smooth corners and a floating menu.
 */
export function Select({ value, onChange, options, "aria-label": ariaLabel, id, className, fullWidth = false, disabled = false, portalMenu = false, variant = "default", "aria-invalid": ariaInvalid, "aria-describedby": ariaDescribedby }: SelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  const selectedOption = options.find((o) => o.value === value);

  const getMenuPosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return null;

    const width = Math.min(rect.width, window.innerWidth - 16);
    const left = Math.min(Math.max(rect.left, 8), window.innerWidth - width - 8);
    return {
      top: rect.bottom + 6,
      left,
      width,
      maxHeight: Math.max(0, window.innerHeight - 16),
    };
  };

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }
    if (portalMenu) setMenuPosition(getMenuPosition());
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const handler = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!containerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("pointerdown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !portalMenu) return;
    const updatePosition = () => {
      const position = getMenuPosition();
      if (!position) return;

      const menuHeight = menuRef.current?.getBoundingClientRect().height ?? 0;
      const rect = triggerRef.current?.getBoundingClientRect();
      const roomBelow = rect ? window.innerHeight - rect.bottom : 0;
      const shouldOpenAbove = Boolean(rect && roomBelow < menuHeight + 6 && rect.top > roomBelow);
      const top = shouldOpenAbove && rect
        ? rect.top - menuHeight - 6
        : rect
          ? rect.bottom + 6
          : position.top;
      setMenuPosition({
        ...position,
        top: Math.max(8, Math.min(top, window.innerHeight - menuHeight - 8)),
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    document.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, options.length, portalMenu]);

  const menu = open && (
    <div
      ref={menuRef}
      id={menuId}
      className={[styles.menu, portalMenu ? styles.menuPortal : "", fullWidth ? styles.menuFullWidth : ""].filter(Boolean).join(" ")}
      role="listbox"
      style={portalMenu && menuPosition ? {
        top: menuPosition.top,
        left: menuPosition.left,
        width: menuPosition.width,
        maxHeight: menuPosition.maxHeight,
      } : undefined}
    >
      {options.map((option) => (
        <button
          key={option.value}
          role="option"
          aria-selected={option.value === value}
          className={[styles.item, option.value === value ? styles.active : ""].join(" ")}
          onClick={() => {
            onChange(option.value);
            setOpen(false);
            triggerRef.current?.focus();
          }}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  return (
    <div ref={containerRef} className={[styles.select, fullWidth ? styles.fullWidth : "", className].filter(Boolean).join(" ")}>
      <button
        type="button"
        ref={triggerRef}
        id={id}
        className={[styles.button, fullWidth ? styles.buttonFullWidth : "", variant === "field" ? styles.buttonField : ""].filter(Boolean).join(" ")}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? menuId : undefined}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedby}
        disabled={disabled}
        onClick={toggleMenu}
      >
        <span className={styles.label}>{selectedOption?.label ?? ""}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {portalMenu && menuPosition && menu && typeof document !== "undefined"
        ? createPortal(menu, document.body)
        : menu}
    </div>
  );
}
