import React, { useEffect, useRef } from 'react';
import * as Blockly from 'blockly';
import { buildToolbox, QADAM_BLOCKLY_THEME, registerScratchBlocks } from '../scratch/blocks';
import { generatePseudocode } from '../scratch/runtime';

interface ScratchEditorProps {
  allowedBlocks?: string[];
  initialWorkspace?: any;
  storageKey?: string;
  onChange: (workspaceJson: any, pseudocode: string) => void;
}

export const ScratchEditor: React.FC<ScratchEditorProps> = ({
  allowedBlocks,
  initialWorkspace,
  storageKey,
  onChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const autosaveTimer = useRef<number | null>(null);

  useEffect(() => {
    registerScratchBlocks();
    if (!containerRef.current) return;

    const ws = Blockly.inject(containerRef.current, {
      toolbox: buildToolbox(allowedBlocks),
      media: '/blockly-media/',
      renderer: 'zelos',
      theme: QADAM_BLOCKLY_THEME,
      grid: { spacing: 24, length: 3, colour: '#323c4d', snap: true },
      zoom: { controls: true, wheel: true, startScale: 0.9, maxScale: 1.4, minScale: 0.55 },
      trashcan: true,
      move: { scrollbars: true, drag: true, wheel: true },
    });

    workspaceRef.current = ws;

    // Load initial workspace or saved draft
    let loaded = false;
    if (storageKey) {
      try {
        const draft = localStorage.getItem(storageKey);
        if (draft) {
          Blockly.serialization.workspaces.load(JSON.parse(draft), ws);
          loaded = true;
        }
      } catch {
        // ignore invalid draft
      }
    }
    if (!loaded && initialWorkspace) {
      try {
        Blockly.serialization.workspaces.load(initialWorkspace, ws);
      } catch {
        // ignore
      }
    }

    const emitChange = () => {
      const json = Blockly.serialization.workspaces.save(ws);
      const pseudo = generatePseudocode(json);
      onChange(json, pseudo);

      if (storageKey) {
        if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
        autosaveTimer.current = window.setTimeout(() => {
          try {
            localStorage.setItem(storageKey, JSON.stringify(json));
          } catch {
            // ignore quota errors
          }
        }, 800);
      }
    };

    emitChange();
    ws.addChangeListener((event: Blockly.Events.Abstract) => {
      if (event.isUiEvent) return;
      emitChange();
    });

    const handleResize = () => Blockly.svgResize(ws);
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
      ws.dispose();
      workspaceRef.current = null;
    };
  }, [storageKey, JSON.stringify(allowedBlocks || [])]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '460px',
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1.5px solid var(--ebony-border)',
      }}
    />
  );
};
