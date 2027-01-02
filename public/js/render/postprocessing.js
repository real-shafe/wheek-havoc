// What happens to every frame: world, paws, bloom, final shader, tone mapping, antialiasing.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { scene, camera, vmScene, vmCamera } from './scene.js';
import { renderer } from './renderer.js';
import { bloomPass, finalPass } from './passes.js';

// post-processing
export const composer = new EffectComposer(renderer);

const worldPass = new RenderPass(scene, camera);
const vmPass = new RenderPass(vmScene, vmCamera);
vmPass.clear = false;
vmPass.clearDepth = true;
const outputPass = new OutputPass();
export const antiAlias = new ShaderPass(FXAAShader);
composer.addPass(worldPass);
composer.addPass(vmPass);
composer.addPass(bloomPass);
composer.addPass(finalPass);
composer.addPass(outputPass);
composer.addPass(antiAlias);
