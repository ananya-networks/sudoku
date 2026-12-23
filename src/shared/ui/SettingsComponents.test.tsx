import { fireEvent, render, screen } from '@testing-library/react-native';
import { themes, type ThemeId } from '../theme/tokens';
import { SettingsIconButton, SettingToggleRow, ThemeSelector } from './SettingsComponents';

describe('SettingsComponents', () => {
  it('triggers onPress for SettingsIconButton', async () => {
    const onPress = jest.fn();
    await render(<SettingsIconButton colors={themes.default} onPress={onPress} />);

    await fireEvent.press(screen.getByLabelText('Settings'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders SettingToggleRow and emits value changes', async () => {
    const onValueChange = jest.fn();
    await render(
      <SettingToggleRow
        title="Mistake Limit"
        description="End game after 5 mistakes"
        value={true}
        onValueChange={onValueChange}
        colors={themes.default}
      />,
    );

    const toggle = screen.getByLabelText('Mistake Limit');
    expect(toggle.props.accessibilityState).toEqual({ checked: true });

    await fireEvent(toggle, 'valueChange', false);
    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it.each(['default', 'midnight', 'warm-cream', 'sage'] as ThemeId[])(
    'renders all four themes and highlights %s when selected',
    async (selectedTheme) => {
      const onSelectTheme = jest.fn();
      await render(
        <ThemeSelector selectedTheme={selectedTheme} colors={themes[selectedTheme]} onSelectTheme={onSelectTheme} />,
      );

      expect(screen.getByLabelText('Default theme').props.accessibilityState).toEqual({
        selected: selectedTheme === 'default',
      });
      expect(screen.getByLabelText('Midnight theme').props.accessibilityState).toEqual({
        selected: selectedTheme === 'midnight',
      });
      expect(screen.getByLabelText('Warm Cream theme').props.accessibilityState).toEqual({
        selected: selectedTheme === 'warm-cream',
      });
      expect(screen.getByLabelText('Sage theme').props.accessibilityState).toEqual({
        selected: selectedTheme === 'sage',
      });

      await fireEvent.press(screen.getByLabelText('Sage theme'));
      expect(onSelectTheme).toHaveBeenCalledWith('sage');
    },
  );
});
