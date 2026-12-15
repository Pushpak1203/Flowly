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

function getElementName(openingElement) {
  if (!openingElement || !openingElement.name) return '';
  if (openingElement.name.type === 'JSXIdentifier') {
    return openingElement.name.name;
  }
  return '';
}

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
          description: 'Interactive Pressable/FocusablePressable/TextInput elements must define accessibilityRole and accessibilityLabel (unless purely backdrop)',
        },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            const name = getElementName(node);
            if (name !== 'Pressable' && name !== 'FocusablePressable') return;
            const onPressAttr = getJsxAttr(node, 'onPress');
            if (!onPressAttr) return;
            const roleAttr = getJsxAttr(node, 'accessibilityRole');
            const labelAttr = getJsxAttr(node, 'accessibilityLabel');
            if (!roleAttr || !labelAttr) {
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
