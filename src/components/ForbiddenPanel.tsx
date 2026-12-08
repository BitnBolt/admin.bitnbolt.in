export default function ForbiddenPanel({
  title = 'Access denied',
  permission,
  detail,
}: {
  title?: string;
  permission?: string;
  detail?: string;
}) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-amber-900/90">
        {detail ||
          (permission
            ? `You need the ${permission} permission to open this page.`
            : 'You do not have permission to view this page.')}
      </p>
      {permission ? (
        <p className="mt-3 text-xs text-amber-800">
          Required: <code className="rounded bg-amber-100 px-1">{permission}</code>
        </p>
      ) : null}
    </div>
  );
}
