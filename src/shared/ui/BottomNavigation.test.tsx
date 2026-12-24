import { fireEvent, render, screen } from '@testing-library/react-native';
import { themes } from '../theme/tokens';
import { BottomNavigation } from './BottomNavigation';

const mockLinkProps: { href?: string; dismissTo?: boolean; replace?: boolean; push?: boolean }[] = [];
let mockPathname = '/';

jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
  Link: ({
    children,
    href,
    dismissTo,
    replace,
    push,
  }: {
    children: React.ReactNode;
    href: string;
    dismissTo?: boolean;
    replace?: boolean;
    push?: boolean;
  }) => {
    mockLinkProps.push({ href, dismissTo, replace, push });
    return children;
  },
}));

describe('BottomNavigation', () => {
  beforeEach(() => {
    mockLinkProps.length = 0;
    mockPathname = '/';
  });

  it('uses dismissTo for inactive tabs and avoids linking the currently selected tab', async () => {
    await render(<BottomNavigation colors={themes.default} />);

    expect(screen.getByRole('tab', { name: 'Home' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByRole('tab', { name: 'Personal' }).props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByRole('tab', { name: 'Explore' }).props.accessibilityState).toEqual({ disabled: true });

    expect(mockLinkProps).toEqual([{ href: '/profile', dismissTo: true, replace: undefined, push: undefined }]);
  });

  it('links back to Home with dismissTo when on Personal', async () => {
    mockPathname = '/profile';
    await render(<BottomNavigation colors={themes.default} />);

    expect(screen.getByRole('tab', { name: 'Personal' }).props.accessibilityState).toEqual({ selected: true });
    expect(mockLinkProps).toEqual([{ href: '/', dismissTo: true, replace: undefined, push: undefined }]);
  });

  it('fires onTabPress even for the highlighted tab when custom navigation is supplied', async () => {
    const onTabPress = jest.fn();
    await render(<BottomNavigation colors={themes.default} activeHref="/" onTabPress={onTabPress} />);

    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Personal' }));

    expect(onTabPress).toHaveBeenNthCalledWith(1, '/');
    expect(onTabPress).toHaveBeenNthCalledWith(2, '/profile');
    expect(mockLinkProps).toEqual([]);
  });
});
