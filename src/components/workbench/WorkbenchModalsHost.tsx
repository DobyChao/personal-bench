import React from 'react';
import type { ContentBundle, Topic } from '../../types/content';
import {
  AgentPromptModal,
  ExportPublicModal,
  LocalRunAddonModal,
  NewLocalTopicModal,
} from './LocalModals';

interface WorkbenchModalsHostProps {
  bundle: ContentBundle;
  newTopicOpen: boolean;
  onCloseNewTopic: () => void;
  onTopicSaved: (topicId: string) => Promise<void>;
  exportOpen: boolean;
  onCloseExport: () => void;
  localRunTarget: { topicId: string; trackId: string } | null;
  runTopicObj?: Topic;
  onCloseLocalRun: () => void;
  agentPromptTarget: { topicId: string; trackId: string } | null;
  onCloseAgentPrompt: () => void;
}

const WorkbenchModalsHost: React.FC<WorkbenchModalsHostProps> = ({
  bundle,
  newTopicOpen,
  onCloseNewTopic,
  onTopicSaved,
  exportOpen,
  onCloseExport,
  localRunTarget,
  runTopicObj,
  onCloseLocalRun,
  agentPromptTarget,
  onCloseAgentPrompt,
}) => (
  <>
    <NewLocalTopicModal
      open={newTopicOpen}
      bundle={bundle}
      onClose={onCloseNewTopic}
      onSaved={onTopicSaved}
    />
    <ExportPublicModal open={exportOpen} bundle={bundle} onClose={onCloseExport} />
    <LocalRunAddonModal
      open={Boolean(localRunTarget)}
      topic={runTopicObj}
      trackId={localRunTarget?.trackId ?? 'S'}
      onClose={onCloseLocalRun}
    />
    {agentPromptTarget && (
      <AgentPromptModal
        open
        bundle={bundle}
        topicId={agentPromptTarget.topicId}
        trackId={agentPromptTarget.trackId}
        onClose={onCloseAgentPrompt}
      />
    )}
  </>
);

export default WorkbenchModalsHost;
