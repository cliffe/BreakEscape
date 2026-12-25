# frozen_string_literal: true

module BreakEscape
  # EH1 blank cards: GET and POST /games/:id/writable_cards (rules in Game's WritableCards).
  # The browser sends a mode, a member id and a page version id; the server owns the rest.
  module WritableCardActions
    extend ActiveSupport::Concern

    # GET: the members the player may make a card for, and whether they can write or print.
    def writable_cards
      authorize @game, :show? if defined?(Pundit)
      return render_card_not_owner unless @game.player == current_player

      response.headers['Cache-Control'] = 'no-store'
      result = @game.writable_cards_view
      render json: result[:body], status: result[:status]
    end

    # POST { mode: 'write'|'print', member, version? }
    def make_writable_card
      authorize @game, :show? if defined?(Pundit)
      return render_card_not_owner unless @game.player == current_player

      result = with_game_lock do
        @game.make_writable_card!(mode: params[:mode], member: params[:member], version: params[:version])
      end
      render json: result[:body], status: result[:status]
    end

    private

    def render_card_not_owner
      render json: { success: false, reason: 'not_your_game', error: 'Only the player can do that.' }, status: :forbidden
    end
  end
end
