import React from 'react';
import { Product } from '../types';
import { ProductCard } from './ProductCard';

interface HomeProductCardProps {
  product: Product;
}

/** Home-page sections use the same standard card as the product listing. */
export const HomeProductCard: React.FC<HomeProductCardProps> = ({ product }) => <ProductCard product={product} />;
