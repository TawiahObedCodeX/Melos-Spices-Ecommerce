"use client";

import { useEffect, useState } from "react";

/**
 * Returns the chart scale for the current viewport. Charts use this to grow
 * axis labels and reserved label space on desktop without crowding phones.
 */
export function useChartScale() {
  const [scale, setScale] = useState({ desktop: false, wide: false });

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1280px)");
    const wideQuery = window.matchMedia("(min-width: 1920px)");

    function update() {
      setScale({ desktop: desktopQuery.matches, wide: wideQuery.matches });
    }

    update();
    desktopQuery.addEventListener("change", update);
    wideQuery.addEventListener("change", update);
    return () => {
      desktopQuery.removeEventListener("change", update);
      wideQuery.removeEventListener("change", update);
    };
  }, []);

  return scale;
}
