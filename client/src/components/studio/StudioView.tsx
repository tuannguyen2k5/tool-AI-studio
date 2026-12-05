import React, { useEffect } from 'react';
import { LeftAssetPanel } from './LeftAssetPanel';
import { StageCanvas } from './StageCanvas';
import { RightInspector } from './RightInspector';
import { TimelinePanel } from './TimelinePanel';
import { useStudioStore } from '../../store/useStudioStore';

export const StudioView: React.FC = () => {
  const {
    togglePlay,
    splitAtPlayhead,
    duplicateSelectedOrScene,
    deleteSelected,
    undo,
    redo,
    setSelectedSceneIndex,
    selectedSceneIndex,
  } = useStudioStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 's' || e.key === 'S') {
        if (!e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          splitAtPlayhead();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        duplicateSelectedOrScene();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        redo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === ',') {
        setSelectedSceneIndex(selectedSceneIndex - 1);
      } else if (e.key === '.') {
        setSelectedSceneIndex(selectedSceneIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    togglePlay,
    splitAtPlayhead,
    duplicateSelectedOrScene,
    deleteSelected,
    undo,
    redo,
    setSelectedSceneIndex,
    selectedSceneIndex,
  ]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftAssetPanel />
        <StageCanvas />
        <RightInspector />
      </div>
      <TimelinePanel />
    </div>
  );
};
