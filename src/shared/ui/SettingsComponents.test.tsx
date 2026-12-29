import { fireEvent, render, screen } from '@testing-library/react-native';
import { themes, type ThemeId } from '../theme/tokens';
import { SettingSegmentedRow, SettingsIconButton, SettingToggleRow, ThemeSelector } from './SettingsComponents';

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

  it('renders SettingSegmentedRow and emits input mode changes', async () => {
    const onChange = jest.fn();
    await render(
      <SettingSegmentedRow
        title="Input Mode"
        description="Choose whether to select a cell or digit first"
        mode="cell-first"
        onChange={onChange}
        colors={themes.default}
      />,
    );

    expect(screen.getByLabelText('Cell First').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('Digit First').props.accessibilityState).toEqual({ selected: false });
    const flattenStyle = (style: unknown) => (Array.isArray(style) ? Object.assign({}, ...style) : style);
    expect(flattenStyle(screen.getByLabelText('Cell First').props.style).minHeight).toBeGreaterThanOrEqual(48);
    expect(flattenStyle(screen.getByLabelText('Digit First').props.style).minHeight).toBeGreaterThanOrEqual(48);

    await fireEvent.press(screen.getByLabelText('Digit First'));
    expect(onChange).toHaveBeenCalledWith('digit-first');
  });

  it.each(Object.keys(themes) as ThemeId[])(
    'renders all themes and highlights %s when selected',
    async (selectedTheme) => {
      const onSelectTheme = jest.fn();
      await render(
        <ThemeSelector selectedTheme={selectedTheme} colors={themes[selectedTheme]} onSelectTheme={onSelectTheme} />,
      );

      const allRadios = screen.getAllByRole('radio');
      expect(allRadios).toHaveLength(Object.keys(themes).length);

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
      expect(screen.getByLabelText('Rose theme').props.accessibilityState).toEqual({
        selected: selectedTheme === 'rose',
      });
      expect(screen.getByLabelText('Lavender theme').props.accessibilityState).toEqual({
        selected: selectedTheme === 'lavender',
      });

      await fireEvent.press(screen.getByLabelText('Sage theme'));
      expect(onSelectTheme).toHaveBeenCalledWith('sage');
    },
  );
});
