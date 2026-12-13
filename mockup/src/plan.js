import { root } from './dom.js';
import { createPlan } from './lib/plan_factory.js';
export const api = createPlan(root.getElementById('planSvg'), root.getElementById('tip'), root.getElementById('hero'));
