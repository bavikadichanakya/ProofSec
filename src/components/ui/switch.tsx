"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import styles from "./switch.module.css"

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  onCheckedChange?: (checked: boolean) => void;
  checked?: boolean;
  defaultChecked?: boolean;
  size?: "sm" | "default";
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, size = "default", onCheckedChange, checked, defaultChecked, disabled, ...props }, ref) => {
    return (
      <label className={cn(styles.switch, className, disabled && "opacity-50 cursor-not-allowed")}>
        <input 
          type="checkbox" 
          className={styles.toggle}
          checked={checked}
          defaultChecked={defaultChecked}
          disabled={disabled}
          onChange={(e) => {
            onCheckedChange?.(e.target.checked);
            props.onChange?.(e);
          }}
          ref={ref}
          {...props} 
        />
        <span className={styles.slider}></span>
      </label>
    )
  }
)
Switch.displayName = "Switch"

export { Switch }
