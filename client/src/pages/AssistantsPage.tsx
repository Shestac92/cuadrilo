import { PERSONAL_TOKEN_DAYS, PERSONAL_TOKEN_NAME_MAX } from '@cuadrilo/shared/api';
import {
  ActionIcon,
  Badge,
  Button,
  Code,
  CopyButton,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { IconCheck, IconCopy, IconKey, IconPlugConnectedX } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

import { type AssistantConnection, api } from '../api';
import { DialogButtons, DialogTitle, ErrorAlert, Hint, PageHeader, Row, RowList } from '../components/ui';
import { formatDate, formatDateTime, t } from '../i18n';

/** What the teacher pastes into ChatGPT or Claude: this server's MCP address. */
const MCP_ADDRESS = `${window.location.origin}/mcp`;

/**
 * Teacher: AI assistants (ChatGPT, Claude) connected to their lessons through
 * the MCP server — the address to connect one, and the connections, each of
 * which can be ended at once.
 */
export default function AssistantsPage() {
  const [connections, setConnections] = useState<AssistantConnection[]>();
  const [disconnecting, setDisconnecting] = useState<AssistantConnection>();
  const [makingToken, setMakingToken] = useState(false);
  const [error, setError] = useState<string>();

  const load = () => api.listAssistantConnections().then(setConnections, (e: Error) => setError(e.message));
  // biome-ignore lint/correctness/useExhaustiveDependencies: the list is loaded once, when the page opens.
  useEffect(() => void load(), []);

  return (
    <section>
      <PageHeader title={t('assistants.title')} />
      <Paper className="card-edge" p="md" mb="lg">
        <Text fw={600} mb={4}>
          {t('assistants.address')}
        </Text>
        <Group gap="xs" wrap="nowrap">
          <Code fz="sm">{MCP_ADDRESS}</Code>
          <CopyButton value={MCP_ADDRESS}>
            {({ copied, copy }) => (
              <Tooltip label={copied ? t('assistants.copied') : t('assistants.copy')}>
                <ActionIcon variant="subtle" onClick={copy} aria-label={t('assistants.copy')}>
                  {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                </ActionIcon>
              </Tooltip>
            )}
          </CopyButton>
        </Group>
        <Hint mt="xs">{t('assistants.addressHint')}</Hint>
      </Paper>
      <Paper className="card-edge" p="md" mb="lg">
        <Text fw={600} mb={4}>
          {t('assistants.tokenTitle')}
        </Text>
        <Hint mb="sm">{t('assistants.tokenHint')}</Hint>
        <Button variant="default" leftSection={<IconKey size={16} />} onClick={() => setMakingToken(true)}>
          {t('assistants.tokenCreate')}
        </Button>
      </Paper>

      <ErrorAlert error={error} />
      {!connections && !error && <Hint>{t('common.loading')}</Hint>}
      {connections?.length === 0 && <Text c="dimmed">{t('assistants.empty')}</Text>}
      <RowList>
        {connections?.map((connection) => (
          <Row
            key={connection.id}
            actions={
              <Button
                variant="default"
                color="red"
                leftSection={<IconPlugConnectedX size={16} />}
                onClick={() => setDisconnecting(connection)}
              >
                {t('assistants.disconnect')}
              </Button>
            }
          >
            <Group gap="xs">
              <Text fw={600}>{connection.clientName}</Text>
              {connection.kind === 'token' && (
                <Badge variant="light" leftSection={<IconKey size={12} />}>
                  {t('assistants.tokenBadge')}
                </Badge>
              )}
            </Group>
            <Hint>
              {t('assistants.connectedOn', { date: formatDate(connection.connectedAt) })} ·{' '}
              {connection.lastUsedAt
                ? t('assistants.lastUsed', { date: formatDateTime(connection.lastUsedAt) })
                : t('assistants.neverUsed')}
              {connection.expiresAt && ` · ${t('assistants.tokenExpires', { date: formatDate(connection.expiresAt) })}`}
            </Hint>
          </Row>
        ))}
      </RowList>

      <TokenDialog opened={makingToken} onClose={() => setMakingToken(false)} onMade={load} />
      <DisconnectDialog
        connection={disconnecting}
        onClose={() => setDisconnecting(undefined)}
        onDisconnected={(id) => {
          setConnections((list) => list?.filter((connection) => connection.id !== id));
          setDisconnecting(undefined);
        }}
      />
    </section>
  );
}

function DisconnectDialog({
  connection,
  onClose,
  onDisconnected,
}: {
  connection: AssistantConnection | undefined;
  onClose: () => void;
  onDisconnected: (id: number) => void;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a dialog opened for another connection starts without the last error.
  useEffect(() => setError(undefined), [connection]);

  const disconnect = async () => {
    if (!connection) return;
    setWorking(true);
    try {
      await api.disconnectAssistant(connection.id);
      onDisconnected(connection.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Modal
      opened={!!connection}
      onClose={onClose}
      title={
        <DialogTitle>{connection && t('assistants.disconnectTitle', { client: connection.clientName })}</DialogTitle>
      }
      centered
    >
      <Text size="sm">{t('assistants.disconnectText')}</Text>
      {error && (
        <Text size="sm" c="red" mt="sm">
          {error}
        </Text>
      )}
      <DialogButtons onCancel={onClose}>
        <Button loading={working} onClick={disconnect}>
          {t('assistants.disconnect')}
        </Button>
      </DialogButtons>
    </Modal>
  );
}

/** Makes a personal access token and shows it once: only its hash stays on the server. */
function TokenDialog({ opened, onClose, onMade }: { opened: boolean; onClose: () => void; onMade: () => void }) {
  const [name, setName] = useState('');
  const [days, setDays] = useState<30 | 90 | 365>(90);
  const [token, setToken] = useState<string>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a dialog opened again starts empty (and the token is gone).
  useEffect(() => {
    setName('');
    setDays(90);
    setToken(undefined);
    setError(undefined);
  }, [opened]);

  const make = async () => {
    setWorking(true);
    setError(undefined);
    try {
      setToken((await api.createPersonalToken(name, days)).token);
      onMade();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  };
  const header = `Bearer ${token}`;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<DialogTitle>{token ? t('assistants.tokenReady') : t('assistants.tokenCreate')}</DialogTitle>}
      centered
      size="lg"
    >
      {token ? (
        <>
          <Text size="sm" mb="sm">
            {t('assistants.tokenShownOnce')}
          </Text>
          <Text size="sm" fw={600} mb={4}>
            {t('assistants.tokenHeaderValue')}
          </Text>
          <Group gap="xs" wrap="nowrap">
            <Code fz="sm" style={{ wordBreak: 'break-all' }}>
              {header}
            </Code>
            <CopyButton value={header}>
              {({ copied, copy }) => (
                <Tooltip label={copied ? t('assistants.copied') : t('assistants.copy')}>
                  <ActionIcon variant="subtle" onClick={copy} aria-label={t('assistants.copy')}>
                    {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  </ActionIcon>
                </Tooltip>
              )}
            </CopyButton>
          </Group>
          <Group justify="flex-end" mt="lg">
            <Button onClick={onClose}>{t('assistants.tokenDone')}</Button>
          </Group>
        </>
      ) : (
        <>
          <TextInput
            label={t('assistants.tokenName')}
            description={t('assistants.tokenNameHint')}
            value={name}
            maxLength={PERSONAL_TOKEN_NAME_MAX}
            onChange={(event) => setName(event.currentTarget.value)}
            data-autofocus
          />
          <Text size="sm" fw={500} mt="md" mb={4}>
            {t('assistants.tokenValidFor')}
          </Text>
          <SegmentedControl
            value={String(days)}
            onChange={(value) => setDays(Number(value) as 30 | 90 | 365)}
            data={PERSONAL_TOKEN_DAYS.map((count) => ({
              value: String(count),
              label: t('assistants.tokenDays', { days: count }),
            }))}
          />
          {error && (
            <Text size="sm" c="red" mt="sm">
              {error}
            </Text>
          )}
          <DialogButtons onCancel={onClose}>
            <Button loading={working} disabled={!name.trim()} onClick={make}>
              {t('assistants.tokenMake')}
            </Button>
          </DialogButtons>
        </>
      )}
    </Modal>
  );
}
