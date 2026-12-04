import React, { useEffect, useState } from 'react';
import {
  Container, Typography, Box, Rating, TextField, Button, Grid,
  Card, CardContent, Avatar, Chip, CircularProgress, Alert,
  Divider, Pagination, IconButton, Table, TableBody, TableCell,
  TableHead, TableRow, Dialog, DialogActions, DialogContent, DialogTitle
} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import DeleteIcon from '@mui/icons-material/Delete';
import { reviewsApi } from '../services/api';
import { useSelector } from 'react-redux';
import { fixed } from '../utils/format';

function AverageRating({ value, count }) {
  const avg = value || 0;
  const rounded = Math.round(avg * 2) / 2;
  const stars = Array.from({ length: 5 }, (_, i) => {
    const fill = Math.max(0, Math.min(1, rounded - i));
    return (
      <Box key={i} sx={{ position: 'relative', display: 'inline-block' }}>
        <StarIcon sx={{ color: 'action.disabled' }} />
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: `${fill * 100}%`,
            overflow: 'hidden',
            color: 'warning.main',
          }}
        >
          <StarIcon />
        </Box>
      </Box>
    );
  });

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography variant="h4" component="span" fontWeight="bold">{fixed(avg, 1) || '0.0'}</Typography>
      <Box>{stars}</Box>
      <Typography variant="body2" color="textSecondary">({count} reviews)</Typography>
    </Box>
  );
}

function ReviewForm({ productId, onSubmit, userId }) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      setError('Please select a rating');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await reviewsApi.post('/', {
        prod_id: productId,
        rating,
        title,
        review_text: text,
      });
      setRating(0);
      setTitle('');
      setText('');
      onSubmit();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  if (!userId) {
    return (
      <Alert severity="info">
        You must be logged in to write a review.
        <a href="/login" style={{ marginLeft: 8 }}>Log in</a>
      </Alert>
    );
  }

  return (
    <Box sx={{ mb: 4 }}>
      <Typography variant="h6" gutterBottom>Write a Review</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box component="form" onSubmit={handleSubmit}>
        <Box sx={{ mb: 2 }}>
          <Rating
            name="rating"
            value={rating}
            onChange={(_, val) => setRating(val)}
            size="large"
          />
        </Box>
        <TextField
          fullWidth
          label="Review Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          sx={{ mb: 2 }}
          required
        />
        <TextField
          fullWidth
          label="Your Review"
          multiline
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          sx={{ mb: 2 }}
          required
        />
        <Button variant="contained" type="submit" disabled={submitting}>
          {submitting ? <CircularProgress size={24} /> : 'Submit Review'}
        </Button>
      </Box>
    </Box>
  );
}

function ReviewCard({ review, userId, onDeleted, onHelpful }) {
  const [helpfulClicked, setHelpfulClicked] = useState(false);
  const isOwn = review.user_id === userId;

  const handleHelpful = async () => {
    if (helpfulClicked) return;
    setHelpfulClicked(true);
    try {
      await reviewsApi.post(`/${review.review_id}/helpful`);
      onHelpful?.(review.review_id);
    } catch {
      setHelpfulClicked(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await reviewsApi.delete(`/${review.review_id}`);
      onDeleted?.(review.review_id);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete');
    }
  };

  return (
    <Card variant="outlined" sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <Avatar sx={{ mr: 1, bgcolor: 'primary.main' }}>
            {(review.username || review.customer_name || 'U')[0].toUpperCase()}
          </Avatar>
          <Box flex={1}>
            <Typography variant="subtitle2">{review.username || review.customer_name || 'Anonymous'}</Typography>
            <Rating value={review.rating} size="small" readOnly />
          </Box>
          <Chip label={new Date(review.created_at || review.review_date).toLocaleDateString()} size="small" />
          {isOwn && (
            <IconButton size="small" color="error" onClick={handleDelete}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
        {review.title && <Typography variant="subtitle1" fontWeight="bold">{review.title}</Typography>}
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
          {review.review_text || review.text}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', mt: 2, gap: 1 }}>
          <Button size="small" onClick={handleHelpful} disabled={helpfulClicked}>
            Helpful ({review.helpful_count || 0})
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function Reviews({ productId }) {
  const [reviews, setReviews] = useState([]);
  const [avgRating, setAvgRating] = useState({ rating: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const { user } = useSelector((state) => state.auth);
  const userId = user?.user_id;
  const PER_PAGE = 10;

  const fetchReviews = async () => {
    setLoading(true);
    setError(null);
    try {
      const [reviewsRes, avgRes] = await Promise.all([
        reviewsApi.get(`/product/${productId}`),
        reviewsApi.get(`/product/${productId}/average`),
      ]);
      setReviews(reviewsRes.data.reviews || []);
      setAvgRating({ rating: avgRes.data.avg_rating || 0, count: avgRes.data.total_reviews || reviewsRes.data.reviews?.length || 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [productId]);

  const currentPageReviews = reviews.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalPages = Math.ceil(reviews.length / PER_PAGE);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={fetchReviews}>Retry</Button>}>
        {error}
      </Alert>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ mb: 4, p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6}>
            <AverageRating value={avgRating.rating} count={avgRating.count} />
          </Grid>
          <Grid item xs={12} sm={6} sx={{ textAlign: 'right' }}>
            <Chip label={`${avgRating.count} total reviews`} color="primary" variant="outlined" />
          </Grid>
        </Grid>
      </Box>

      <ReviewForm
        productId={productId}
        onSubmit={fetchReviews}
        userId={userId}
      />

      <Typography variant="h5" gutterBottom>Customer Reviews</Typography>

      {reviews.length === 0 ? (
        <Alert severity="info">No reviews yet. Be the first to write one!</Alert>
      ) : (
        <>
          {currentPageReviews.map((review) => (
            <ReviewCard
              key={review.review_id}
              review={review}
              userId={userId}
              onDeleted={(id) => setReviews((prev) => prev.filter((r) => r.review_id !== id))}
              onHelpful={(id) =>
                setReviews((prev) =>
                  prev.map((r) =>
                    r.review_id === id ? { ...r, helpful_count: (r.helpful_count || 0) + 1 } : r
                  )
                )
              }
            />
          ))}
          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
              <Pagination count={totalPages} page={page} onChange={(_, val) => setPage(val)} />
            </Box>
          )}
        </>
      )}
    </Container>
  );
}

