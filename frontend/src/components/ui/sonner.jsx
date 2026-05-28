"use client";
import { useState, useEffect } from "react"
import { Toaster as Sonner } from "sonner"

const Toaster = ({
  ...props
}) => {
  const [theme, setTheme] = useState("system")

  useEffect(() => {
    const root = document.documentElement
    const isDark = root.classList.contains("dark")
    setTheme(isDark ? "dark" : "light")
    
    // 监听主题变化
    const observer = new MutationObserver(() => {
      const isDark = root.classList.contains("dark")
      setTheme(isDark ? "dark" : "light")
    })
    
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class"]
    })
    
    return () => observer.disconnect()
  }, [])

  return (
    (<Sonner
      theme={theme}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props} />)
  );
}

export { Toaster }
