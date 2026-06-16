import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DrawerActions } from '@react-navigation/native';

import { COLORS } from '../constants/colors';
import { FONT_SIZE, FONT_WEIGHT } from '../constants/typography';
import Header from '../components/Header';
import SearchBar from '../components/SearchBar';
import PromoBanner from '../components/PromoBanner';
import CategoryList from '../components/CategoryList';
import CoffeeCard from '../components/CoffeeCard';
import { SCREENS } from '../navigation/SCREENS';
import type { HomeStackParamList, CoffeeItem } from '../navigation/types';
import { fetchCoffeeMenu, type ApiCoffeeItem } from '../api';
import { useAppSelector } from '../store/store';

const CATEGORIES = [
  { id: 'all',       label: 'All Coffee' },
  { id: 'machiato',  label: 'Machiato' },
  { id: 'latte',     label: 'Latte' },
  { id: 'americano', label: 'Americano' },
  { id: 'espresso',  label: 'Espresso' },
];

// Converts a raw API item to the CoffeeItem shape used across the app.
// Price and rating are derived from the item id since the API doesn't provide them.
function mapApiItem(apiItem: ApiCoffeeItem): CoffeeItem {
  return {
    id: apiItem.id.toString(),
    name: apiItem.title,
    // Use ingredients as the subtitle (e.g. "Espresso + Milk")
    type: apiItem.ingredients.join(' + ') || apiItem.description.split('.')[0],
    // Spread price across $2.99–$5.49 and rating across 4.0–4.9
    price: parseFloat((2.99 + (apiItem.id % 6) * 0.5).toFixed(2)),
    rating: parseFloat((4.0 + (apiItem.id % 10) * 0.1).toFixed(1)),
    imageUrl: apiItem.image,
    isFavourite: false,
  };
}

// Wrapper with stable onPress — lets React.memo on CoffeeCard actually skip re-renders
const CoffeeCardItem = React.memo(function CoffeeCardItem({
  item,
  onOpenDetails,
}: {
  item: CoffeeItem;
  onOpenDetails: (item: CoffeeItem) => void;
}) {
  const handlePress = useCallback(() => onOpenDetails(item), [item, onOpenDetails]);
  return (
    <CoffeeCard
      name={item.name}
      type={item.type}
      price={item.price}
      rating={item.rating}
      imageUrl={item.imageUrl}
      isFavourite={item.isFavourite}
      onPress={handlePress}
      onAddToCart={handlePress}
    />
  );
});

type Props = NativeStackScreenProps<HomeStackParamList, typeof SCREENS.HOME>;

export default function HomeScreen({ navigation }: Props) {
  // Total quantity across all cart items, read from Redux store
  const cartCount = useAppSelector(state =>
    state.cart.reduce((sum, item) => sum + item.quantity, 0),
  );

  // API data state
  const [items, setItems] = useState<CoffeeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch the coffee menu from the API on first render
  useEffect(() => {
    fetchCoffeeMenu()
      .then(data => setItems(data.map(mapApiItem)))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const openDetails = useCallback((item: CoffeeItem) => {
    navigation.navigate(SCREENS.COFFEE_DETAILS, item);
  }, [navigation]);

  const onCartPress = useCallback(() => navigation.navigate(SCREENS.CART), [navigation]);
  const onMenuPress = useCallback(() => navigation.dispatch(DrawerActions.openDrawer()), [navigation]);

  // useMemo prevents re-creating the header JSX on every render
  const listHeader = useMemo(() => (
    <>
      <Header
        logoUrl="https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=80"
        greeting="Good morning! ☕"
        title="What's your order?"
        cartCount={cartCount}
        onCartPress={onCartPress}
        onMenuPress={onMenuPress}
      />

      <View style={styles.section}>
        <SearchBar
          onFilterPress={() => {}}
          suggestions={['Caffe Mocha', 'Flat White', 'Cappuccino', 'Americano', 'Latte', 'Espresso', 'Machiato']}
        />
      </View>

      <View style={styles.section}>
        <PromoBanner
          tag="Promo"
          title={'Buy one get\none FREE'}
          imageUrl="https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800"
          onPress={() => {}}
        />
      </View>

      <View style={styles.section}>
        <CategoryList
          categories={CATEGORIES}
          title="Categories"
          onSelect={() => {}}
          onSeeAll={() => {}}
        />
      </View>

      <View style={styles.section}>
        <CategoryList
          categories={[]}
          title="Popular drinks"
          onSeeAll={() => {}}
        />
      </View>
    </>
  ), [cartCount, onCartPress, onMenuPress]);

  const renderItem = useCallback(({ item }: { item: CoffeeItem }) => (
    <CoffeeCardItem item={item} onOpenDetails={openDetails} />
  ), [openDetails]);

  // Shown in place of the grid while loading or when an error occurs
  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading menu…</Text>
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.centered}>
          <Text style={styles.errorText}>Failed to load menu</Text>
          <Text style={styles.errorDetail}>{error}</Text>
        </View>
      );
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <FlatList
        data={items}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    paddingTop: 16,
    // Extra space so the last row isn't hidden under the absolute tab bar
    paddingBottom: 100,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  // Applied to each two-item row by FlatList
  row: {
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 12,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    fontSize: FONT_SIZE.sm,
  },
  errorText: {
    color: COLORS.textWhite,
    fontSize: FONT_SIZE.md,
    fontWeight: FONT_WEIGHT.semiBold,
    marginBottom: 4,
  },
  errorDetail: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZE.xs,
  },
});
