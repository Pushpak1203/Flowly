/**
 * Zero-dependency ESLint 9 flat-config plugin providing core React Native
 * accessibility checks compatible with eslint@^9.39.5 and Expo SDK 58
 * (since eslint-plugin-react-native-a11y@3.5.1 only supports ESLint <= 8).
 */
function getJsxAttr(openingElement, attrName) {
  return (openingElement.attributes || []).find(
    (attr) =>
      attr &&
      attr.type === 'JSXAttribute' &&
      attr.name &&
      attr.name.name === attrName
  );
}

function hasValidAttr(openingElement, attrName) {
  const attr = getJsxAttr(openingElement, attrName);
  if (!attr || !attr.value) return false;
  if (attr.value.type === 'Literal') {
    return String(attr.value.value || '').trim().length > 0;
  }
  if (attr.value.type === 'JSXExpressionContainer') {
    const expr = attr.value.expression;
    if (!expr) return false;
    if (expr.type === 'Identifier' && expr.name === 'undefined') return false;
    if (expr.type === 'Literal') {
      return String(expr.value || '').trim().length > 0;
    }
    return true;
  }
  return true;
}

function getElementName(openingElement) {
  if (!openingElement || !openingElement.name) return '';
  if (openingElement.name.type === 'JSXIdentifier') {
    return openingElement.name.name;
  }
  return '';
}

const PRESSABLE_ELEMENTS = new Set([
  'Pressable',
  'FocusablePressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
]);

const SWITCH_ELEMENTS = new Set(['RoseSwitch', 'Switch']);

module.exports = {
  meta: {
    name: 'flowly-rn-a11y',
    version: '1.0.0',
  },
  rules: {
    'no-disabled-font-scaling': {
      meta: {
        type: 'problem',
        docs: {
          description: 'Disallow allowFontScaling={false} so OS font scaling works up to 200%',
        },
        schema: [],
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (
              node.name &&
              node.name.name === 'allowFontScaling' &&
              node.value &&
              node.value.type === 'JSXExpressionContainer' &&
              node.value.expression &&
              node.value.expression.type === 'Literal' &&
              node.value.expression.value === false
            ) {
              context.report({
                node,
                message: 'Do not set allowFontScaling={false}; text must scale with OS settings.',
              });
            }
          },
        };
      },
    },
    'interactive-needs-role-and-label': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Interactive Pressable/Touchable elements must define accessibilityRole and accessibilityLabel; switches must define accessibilityLabel',
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getElementName(node);
            if (SWITCH_ELEMENTS.has(name)) {
              if (!hasValidAttr(node, 'accessibilityLabel')) {
                context.report({
                  node,
                  message: `${name} must specify accessibilityLabel.`,
                });
              }
              return;
            }
            if (!PRESSABLE_ELEMENTS.has(name)) return;
            const onPressAttr = getJsxAttr(node, 'onPress');
            if (!onPressAttr) return;
            if (!hasValidAttr(node, 'accessibilityRole') || !hasValidAttr(node, 'accessibilityLabel')) {
              context.report({
                node,
                message: `${name} with onPress must specify both accessibilityRole and accessibilityLabel.`,
              });
            }
          },
        };
      },
    },
  },
};
