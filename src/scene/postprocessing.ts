import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export interface PostPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  onSceneRenderStats: (calls: number, triangles: number) => void
): PostPipeline {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);

  const origRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
    onSceneRenderStats(r.info.render.calls, r.info.render.triangles);
  };

  // Quarter-resolution bloom: 75% less GPU fillrate with smoother neon glow
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.25)), Math.max(1, Math.floor(window.innerHeight * 0.25))),
    0.3,
    0.42,
    0.85
  );

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  return {
    composer,
    bloomPass,
    resize: (width: number, height: number) => {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
      bloomPass.setSize(
        Math.max(1, Math.floor(width * 0.25)),
        Math.max(1, Math.floor(height * 0.25))
      );
    },
    dispose: () => {
      bloomPass.dispose();
      composer.dispose();
    },
  };
}
