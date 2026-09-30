import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

// Register plugins once. Import GSAP from this module (client components only)
// so every animation sees the same registered plugins.
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, CustomEase);

export { CustomEase, gsap, ScrollTrigger, SplitText, useGSAP };
