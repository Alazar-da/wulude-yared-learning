import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, radius } from '../lib/theme';

// ---------- የላይኛው ራስጌ (Back ← ያለው) ----------
export function PageHeader({ title, subtitle, fallbackHref = '/', right = null, back = true, onBack }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 10 }]}>
      <View style={s.headerRow}>
        <View style={s.headerLeft}>
          {back && (
            <Pressable
              accessibilityLabel="ወደ ኋላ ተመለስ"
              onPress={() => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace(fallbackHref))}
              style={s.backBtn}
            >
              <Text style={s.backTxt}>←</Text>
            </Pressable>
          )}
          <View style={{ flexShrink: 1 }}>
            <Text style={s.headerTitle} numberOfLines={1}>{title}</Text>
            {!!subtitle && <Text style={s.headerSub} numberOfLines={1}>{subtitle}</Text>}
          </View>
        </View>
        {right}
      </View>
    </View>
  );
}

export function Screen({ children, bg = C.cream, scroll = true, contentStyle, refreshControl }) {
  if (!scroll) return <View style={{ flex: 1, backgroundColor: bg }}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={[{ padding: 16, gap: 14, paddingBottom: 32 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, gold = false }) {
  return <View style={[s.card, gold && { borderColor: 'rgba(212,175,55,0.5)' }, style]}>{children}</View>;
}

export function H({ children, style }) {
  return <Text style={[s.h, style]}>{children}</Text>;
}

export function T({ children, style, ...rest }) {
  return <Text style={[s.t, style]} {...rest}>{children}</Text>;
}

export function Button({ title, onPress, disabled, loading, variant = 'primary', style, textStyle, small }) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        (disabled || loading) && { opacity: 0.55 },
        pressed && { transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[s.btnTxt, small && { fontSize: 12 }, { color: v.fg }, textStyle]}>{title}</Text>
      )}
    </Pressable>
  );
}

const VARIANTS = {
  primary: { bg: C.navy, fg: C.gold, border: C.navy },
  gold: { bg: C.gold, fg: C.navy, border: C.gold },
  outline: { bg: C.white, fg: C.navy, border: C.navy },
  light: { bg: C.slate100, fg: C.navy, border: C.slate300 },
  danger: { bg: C.redBg, fg: C.redText, border: C.redBorder },
  success: { bg: C.green, fg: C.white, border: C.green },
};

export function Label({ children, style }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Input({ style, multiline, ...rest }) {
  return (
    <TextInput
      placeholderTextColor={C.slate400}
      multiline={multiline}
      style={[s.input, multiline && { minHeight: 80, textAlignVertical: 'top' }, style]}
      {...rest}
    />
  );
}

export function PasswordInput({ value, onChangeText, placeholder = '••••••••', onSubmitEditing }) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ justifyContent: 'center' }}>
      <Input
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={!show}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType={onSubmitEditing ? 'go' : undefined}
        onSubmitEditing={onSubmitEditing}
        style={{ paddingRight: 48 }}
      />
      <Pressable
        onPress={() => setShow((v) => !v)}
        accessibilityLabel={show ? 'የይለፍ ቃል ደብቅ' : 'የይለፍ ቃል አሳይ'}
        style={{ position: 'absolute', right: 10, padding: 6 }}
      >
        <Text style={{ fontSize: 16 }}>{show ? '🙈' : '👁️'}</Text>
      </Pressable>
    </View>
  );
}

export function Notice({ msg, err }) {
  if (!msg && !err) return null;
  const ok = !!msg && !err;
  return (
    <View
      style={[
        s.notice,
        ok
          ? { backgroundColor: C.greenBg, borderColor: C.greenBorder }
          : { backgroundColor: C.redBg, borderColor: C.redBorder },
      ]}
    >
      <Text style={{ color: ok ? C.greenText : C.redText, fontSize: 13 }}>
        {ok ? '✅ ' + msg : '⚠️ ' + err}
      </Text>
    </View>
  );
}

export function Chip({ label, active, onPress, style }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        s.chip,
        active ? { backgroundColor: C.navy, borderColor: C.navy } : { backgroundColor: C.white, borderColor: C.slate300 },
        style,
      ]}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? C.gold : C.slate700 }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ children, bg = C.goldSoft, fg = C.navy, style }) {
  return (
    <View style={[{ backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' }, style]}>
      <Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>{children}</Text>
    </View>
  );
}

export function CheckRow({ checked, onChange, label, style, textStyle }) {
  return (
    <Pressable onPress={() => onChange(!checked)} style={[s.checkRow, style]}>
      <View style={[s.checkBox, checked && { backgroundColor: C.navy, borderColor: C.navy }]}>
        {checked && <Text style={{ color: C.gold, fontSize: 12, fontWeight: '900' }}>✓</Text>}
      </View>
      <Text style={[{ flex: 1, fontSize: 13, color: C.slate700 }, textStyle]}>{label}</Text>
    </Pressable>
  );
}

// ---------- <select> ተተኪ: ዝርዝር ከModal ውስጥ ይመርጣል ----------
// options: [{ value, label }] ወይም ['a','b']
export function Select({ value, onChange, options, placeholder = 'ይምረጡ...', style }) {
  const [open, setOpen] = useState(false);
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) }));
  const current = opts.find((o) => String(o.value) === String(value));
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[s.input, s.selectBox, style]}>
        <Text style={{ color: current ? C.text : C.slate400, fontSize: 14, flex: 1 }} numberOfLines={1}>
          {current ? current.label : placeholder}
        </Text>
        <Text style={{ color: C.slate500 }}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.modalBg} onPress={() => setOpen(false)}>
          <View style={s.modalCard}>
            <ScrollView>
              {opts.map((o) => {
                const active = String(o.value) === String(value);
                return (
                  <Pressable
                    key={String(o.value)}
                    onPress={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    style={[s.option, active && { backgroundColor: C.navy }]}
                  >
                    <Text style={{ color: active ? C.gold : C.text, fontWeight: active ? '700' : '400' }}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

export function Empty({ children }) {
  return (
    <Card style={{ alignItems: 'center', padding: 24 }}>
      <Text style={{ color: C.slate500, fontSize: 13, textAlign: 'center' }}>{children}</Text>
    </Card>
  );
}

export function Loading({ label = 'በመጫን ላይ...' }) {
  return (
    <Card style={{ alignItems: 'center', padding: 24, gap: 8 }}>
      <ActivityIndicator color={C.navy} />
      <Text style={{ color: C.slate500, fontSize: 13 }}>{label}</Text>
    </Card>
  );
}

// ማረጋገጫ ጥያቄ (web ላይ window.confirm)
export function confirmAsync(message, okLabel = 'አዎ') {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => {
    Alert.alert('ማረጋገጫ', message, [
      { text: 'ተው', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

export const s = StyleSheet.create({
  header: { backgroundColor: C.navy, borderBottomWidth: 2, borderBottomColor: C.gold, paddingHorizontal: 12, paddingBottom: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  backTxt: { color: C.gold, fontSize: 18, fontWeight: '700' },
  headerTitle: { color: C.gold, fontSize: 16, fontWeight: '700' },
  headerSub: { color: C.slate300, fontSize: 11 },
  card: { backgroundColor: C.white, borderRadius: radius.lg, borderWidth: 1, borderColor: C.slate200, padding: 16, gap: 10 },
  h: { fontSize: 15, fontWeight: '700', color: C.navy },
  t: { fontSize: 14, color: C.slate700 },
  btn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 12, borderWidth: 1, borderRadius: 10 },
  btnTxt: { fontWeight: '700', fontSize: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#1e293b', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: C.slate300, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: C.text, backgroundColor: C.white },
  selectBox: { flexDirection: 'row', alignItems: 'center' },
  notice: { padding: 12, borderRadius: radius.md, borderWidth: 1 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  checkBox: { width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: C.slate400, alignItems: 'center', justifyContent: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: C.white, borderRadius: radius.lg, maxHeight: '70%', paddingVertical: 6, borderWidth: 2, borderColor: C.gold },
  option: { paddingVertical: 12, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
