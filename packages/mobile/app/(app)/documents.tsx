import * as React from 'react';
import { Redirect } from 'expo-router';
import { RECORDS_ON_WEB } from '@/lib/config';
import { useAuth } from '@/auth/auth';
import { useMyDocuments } from '@/features/queries';
import { errorMessage } from '@/lib/api';
import { openFile } from '@/lib/files';
import { formatDate } from '@/lib/format';
import { Badge, Card, EmptyState, ErrorState, Page, Row, SkeletonCard } from '@/ui/kit';
import { useToast } from '@/ui/overlays';
import { useTheme } from '@/ui/theme';

/** Offer letter, ID proofs and the rest HR keeps on file; tap one to open or share it. */
function DocumentsBody() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const q = useMyDocuments(user?.employee?.id);
  const toast = useToast();
  const [opening, setOpening] = React.useState<string | null>(null);
  const open = async (id: string, name: string) => {
    setOpening(id);
    try { await openFile(`/employees/documents/${id}/download`, name); } catch (e) { toast(errorMessage(e), 'error'); } finally { setOpening(null); }
  };
  return (
    <Page onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      {q.isLoading ? <SkeletonCard rows={3} /> : q.isError && !q.data ? <ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} /> : (q.data?.length ?? 0) === 0 ? (
        <EmptyState icon="document-attach-outline" title="No documents yet" message="Documents your HR team adds to your file show here." />
      ) : (
        <Card padded={false}>
          {q.data!.map((d, i) => (
            <Row key={d.id} icon="document-text-outline" iconTone={d.verifiedAt ? colors.success : colors.holiday} title={d.documentName} subtitle={`${d.documentType}${d.expiryDate ? ` · expires ${formatDate(d.expiryDate)}` : ''}${opening === d.id ? ' · opening…' : ''}`}
              right={d.verifiedAt ? <Badge label="Verified" tone="success" /> : undefined} onPress={() => void open(d.id, d.documentName)} last={i === q.data!.length - 1} />
          ))}
        </Card>
      )}
    </Page>
  );
}

/** Not in the iPhone app (RECORDS_ON_WEB): anything that still points here lands on Home. */
export default function Documents() {
  return RECORDS_ON_WEB ? <Redirect href="/" /> : <DocumentsBody />;
}
