import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** The CSS classes for a button look. Use it on a <Link> to make a link look like a button:
 *  <Link to="/pets" className={getButtonClassName({ variant: "secondary" })}> */
export function getButtonClassName({ variant = "primary", size = "md" }: ButtonLook = {}): string {
  return [styles.button, styles[variant], size === "sm" ? styles.small : ""].filter(Boolean).join(" ");
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLook {}

export function Button({ variant, size, className, type = "button", ...rest }: ButtonProps) {
  const classes = [getButtonClassName({ variant, size }), className].filter(Boolean).join(" ");
  return <button type={type} className={classes} {...rest} />;
}
