import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PDF / HWPX 검수 도구',
  description: 'PDF와 HWPX 문서의 서식(밑줄, 볼드, 자간 등)을 비교 검수합니다.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
