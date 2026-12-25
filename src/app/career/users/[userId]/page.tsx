'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import SidebarLayout from '../../../sidebar-layout';
import ForbiddenPanel from '@/components/ForbiddenPanel';
import { canManageCareers } from '@/lib/admin-permissions';

type Detail = {
  id: string;
  email: string;
  name: string;
  profileComplete: boolean;
  lastSeenAt?: string;
  createdAt?: string;
  profile: {
    firstName: string;
    lastName: string;
    phone: string;
    location: string;
    headline: string;
    bio: string;
    linkedin: string;
    github: string;
    portfolio: string;
    website: string;
    skills: string[];
    education: Array<Record<string, string>>;
    experience: Array<Record<string, string>>;
    projects: Array<Record<string, string>>;
    certifications: Array<Record<string, string>>;
    languages: string;
    achievements: string;
    availability: string;
    preferredRoles: string;
    resumeUrl: string;
    resumeFileName: string;
  };
  applications: Array<{
    id: string;
    jobTitle: string;
    status: string;
    submittedAt: string;
    phone: string;
    college: string;
  }>;
};

export default function CareerUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/career/users/${userId}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load career user');
    setDetail(data.data);
  }, [userId]);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        router.push('/auth/signin');
        return;
      }
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/session`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        router.push('/auth/signin');
        return;
      }
      const session = await res.json();
      setAllowed(canManageCareers(session.data.admin));
      try {
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      }
    })();
  }, [load, router]);

  if (!detail && !error) {
    return (
      <SidebarLayout>
        <p className="p-8 text-sm text-gray-500">Loading…</p>
      </SidebarLayout>
    );
  }

  if (!allowed) {
    return (
      <SidebarLayout>
        <ForbiddenPanel permission="manage_careers" />
      </SidebarLayout>
    );
  }

  if (!detail) {
    return (
      <SidebarLayout>
        <p className="p-8 text-sm text-red-600">{error}</p>
      </SidebarLayout>
    );
  }

  const profile = detail.profile;
  const fullName = `${profile.firstName} ${profile.lastName}`.trim() || detail.email;

  return (
    <SidebarLayout>
      <div className="space-y-4">
        <div>
          <Link href="/career/users" className="text-sm text-blue-600">Back to career users</Link>
          <h1 className="mt-2 text-xl font-bold text-gray-900">{fullName}</h1>
          <p className="text-sm text-gray-500">{detail.email}</p>
          <p className="mt-1 text-sm text-gray-500">
            {detail.profileComplete ? 'Profile complete' : 'Profile incomplete'}
            {detail.lastSeenAt ? ` · Last seen ${new Date(detail.lastSeenAt).toLocaleString('en-IN')}` : ''}
          </p>
        </div>

        <Section title="Contact and summary">
          <Info label="Phone" value={profile.phone} />
          <Info label="Location" value={profile.location} />
          <Info label="Headline" value={profile.headline} />
          <Info label="Preferred roles" value={profile.preferredRoles} />
          <Info label="Availability" value={profile.availability} />
          <Info label="Languages" value={profile.languages} />
          <Info label="About" value={profile.bio} />
        </Section>

        <Section title="Links">
          <Info label="LinkedIn" value={profile.linkedin} href={profile.linkedin} />
          <Info label="GitHub" value={profile.github} href={profile.github} />
          <Info label="Portfolio" value={profile.portfolio} href={profile.portfolio} />
          <Info label="Website" value={profile.website} href={profile.website} />
          <Info label="Resume" value={profile.resumeUrl || profile.resumeFileName} href={profile.resumeUrl} />
        </Section>

        <Section title="Skills">
          <p className="text-sm text-gray-800">{profile.skills.join(', ') || '—'}</p>
        </Section>

        <ListSection title="Projects" items={profile.projects} empty="No projects added" render={(item) => (
          <>
            <p className="font-medium text-gray-900">{item.name || 'Untitled project'}</p>
            <p className="text-sm text-gray-600">{[item.role, item.tech].filter(Boolean).join(' · ')}</p>
            {item.url && <a href={item.url} className="text-sm text-blue-600" target="_blank" rel="noreferrer">{item.url}</a>}
            {item.description && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{item.description}</p>}
          </>
        )} />

        <ListSection title="Education" items={profile.education} empty="No education added" render={(item) => (
          <>
            <p className="font-medium text-gray-900">{item.school || 'School'}</p>
            <p className="text-sm text-gray-600">{[item.degree, item.field, item.start, item.end].filter(Boolean).join(' · ')}</p>
            {item.details && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{item.details}</p>}
          </>
        )} />

        <ListSection title="Experience" items={profile.experience} empty="No experience added" render={(item) => (
          <>
            <p className="font-medium text-gray-900">{item.role || 'Role'}{item.organization ? ` · ${item.organization}` : ''}</p>
            <p className="text-sm text-gray-600">{[item.start, item.end].filter(Boolean).join(' – ')}</p>
            {item.details && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{item.details}</p>}
          </>
        )} />

        <ListSection title="Certifications" items={profile.certifications} empty="No certifications added" render={(item) => (
          <>
            <p className="font-medium text-gray-900">{item.name || 'Certification'}</p>
            <p className="text-sm text-gray-600">{[item.issuer, item.year].filter(Boolean).join(' · ')}</p>
            {item.url && <a href={item.url} className="text-sm text-blue-600" target="_blank" rel="noreferrer">{item.url}</a>}
          </>
        )} />

        <Section title="Achievements">
          <p className="whitespace-pre-wrap text-sm text-gray-800">{profile.achievements || '—'}</p>
        </Section>

        <Section title="Applications">
          {detail.applications.length === 0 ? (
            <p className="text-sm text-gray-500">No applications yet</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {detail.applications.map((item) => (
                <li key={item.id} className="py-2">
                  <p className="font-medium text-gray-900">{item.jobTitle}</p>
                  <p className="text-sm text-gray-500">
                    {item.status} · {new Date(item.submittedAt).toLocaleString('en-IN')}
                    {item.college ? ` · ${item.college}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </SidebarLayout>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg bg-white p-4 shadow">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{title}</h2>
      <div className="mt-3 space-y-2">{children}</div>
    </section>
  );
}

function Info({ label, value, href }: { label: string; value?: string; href?: string }) {
  return (
    <p className="text-sm text-gray-800">
      <span className="font-medium text-gray-500">{label}: </span>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="text-blue-600">{value || href}</a>
      ) : (
        value || '—'
      )}
    </p>
  );
}

function ListSection({
  title,
  items,
  empty,
  render,
}: {
  title: string;
  items: Array<Record<string, string>>;
  empty: string;
  render: (item: Record<string, string>) => React.ReactNode;
}) {
  return (
    <Section title={title}>
      {items.length === 0 ? (
        <p className="text-sm text-gray-500">{empty}</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={`${title}-${index}`} className="rounded border border-gray-100 p-3">
              {render(item)}
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}
