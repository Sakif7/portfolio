import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

import { bezier } from "@/lib/motion";

// Register plugins once. Import GSAP from this module (client components only)
// so every animation sees the same registered plugins.
gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, CustomEase);

// The design's eases by name, so GSAP and CSS curves match exactly.
CustomEase.create("out-expo", bezier.outExpo.join(","));
CustomEase.create("in-out-quart", bezier.inOutQuart.join(","));

export { CustomEase, gsap, ScrollTrigger, SplitText, useGSAP };
